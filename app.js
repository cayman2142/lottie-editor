// Global state
let lottieAnimation = null;
let lottieData = null;
let selectedLayerIndex = null;
let selectedLayerPath = null;

// DOM elements
const fileInput = document.getElementById('fileInput');
const loadBtn = document.getElementById('loadBtn');
const saveBtn = document.getElementById('saveBtn');
const playPauseBtn = document.getElementById('playPauseBtn');
const speedInput = document.getElementById('speedInput');
const animationContainer = document.getElementById('animationContainer');
const layersTree = document.getElementById('layersTree');
const addLayerBtn = document.getElementById('addLayerBtn');
const removeLayerBtn = document.getElementById('removeLayerBtn');
const addLayerModal = document.getElementById('addLayerModal');
const addLayerForm = document.getElementById('addLayerForm');
const cancelAddBtn = document.getElementById('cancelAddBtn');
const closeModal = document.querySelector('.close');
const colorsList = document.getElementById('colorsList');
const colorPickerModal = document.getElementById('colorPickerModal');
const colorPickerInput = document.getElementById('colorPickerInput');
const colorPickerHex = document.getElementById('colorPickerHex');
const colorPickerSwatch = document.getElementById('colorPickerSwatch');
const colorPickerCount = document.getElementById('colorPickerCount');
const colorPickerApply = document.getElementById('colorPickerApply');
const colorPickerCancel = document.getElementById('colorPickerCancel');
const colorPickerClose = document.querySelector('.color-picker-close');

let currentColorKey = null;
let currentColorValue = null;

// Colors data - grouped by unique color value
let colorsData = []; // Array of unique colors with occurrences
let colorsMap = new Map(); // Map<colorKey, colorData> for quick lookup

// Event listeners
loadBtn.addEventListener('click', () => fileInput.click());
fileInput.addEventListener('change', handleFileLoad);
saveBtn.addEventListener('click', handleSave);
playPauseBtn.addEventListener('click', togglePlayPause);
speedInput.addEventListener('input', handleSpeedChange);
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

// File loading
function handleFileLoad(event) {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
        try {
            const jsonData = JSON.parse(e.target.result);
            loadLottieData(jsonData);
        } catch (error) {
            alert('Ошибка при загрузке файла: ' + error.message);
            console.error('File load error:', error);
        }
    };
    reader.readAsText(file);
}

// Load and render Lottie animation
function loadLottieData(data) {
    lottieData = data;
    
    // Validate Lottie structure
    if (!data.layers || !Array.isArray(data.layers)) {
        alert('Неверный формат Lottie файла: отсутствует массив layers');
        return;
    }

    // Clear previous animation
    if (lottieAnimation) {
        lottieAnimation.destroy();
        lottieAnimation = null;
    }

    animationContainer.innerHTML = '';
    animationContainer.classList.add('has-animation');

    // Initialize Lottie animation
    lottieAnimation = lottie.loadAnimation({
        container: animationContainer,
        renderer: 'svg',
        loop: true,
        autoplay: false,
        animationData: lottieData
    });

    // Update UI
    renderLayersTree();
    extractAndRenderColors();
    updateControlsState(true);
    selectedLayerIndex = null;
    selectedLayerPath = null;
    
    renderColorsList();
}

// Render layers tree
function renderLayersTree() {
    layersTree.innerHTML = '';
    
    if (!lottieData || !lottieData.layers) {
        layersTree.innerHTML = '<p class="empty-message">Нет слоев для отображения</p>';
        return;
    }

    // Render layers in reverse order (as Lottie displays them)
    const reversedLayers = [...lottieData.layers].reverse();
    
    reversedLayers.forEach((layer, index) => {
        const actualIndex = lottieData.layers.length - 1 - index;
        renderLayerItem(layer, actualIndex, layersTree, [actualIndex]);
    });
}

function renderLayerItem(layer, index, parent, path) {
    const layerItem = document.createElement('div');
    layerItem.className = 'layer-item';
    layerItem.dataset.index = index;
    layerItem.dataset.path = JSON.stringify(path);
    
    const layerName = layer.nm || `Слой ${index + 1}`;
    const layerType = getLayerTypeName(layer.ty);
    
    layerItem.innerHTML = `
        <span class="layer-icon">${getLayerIcon(layer.ty)}</span>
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
                const shapeName = shape.nm || `Группа ${shapeIndex + 1}`;
                shapeItem.innerHTML = `
                    <span class="layer-icon">📁</span>
                    <span>${shapeName}</span>
                `;
                childrenContainer.appendChild(shapeItem);
            }
        });
    }
}

function getLayerTypeName(type) {
    const types = {
        0: 'Solid',
        1: 'Image',
        2: 'Null',
        3: 'Shape',
        4: 'Shape',
        5: 'Text'
    };
    return types[type] || 'Unknown';
}

function getLayerIcon(type) {
    const icons = {
        0: '▬',
        1: '🖼️',
        2: '○',
        3: '◇',
        4: '◇',
        5: 'T'
    };
    return icons[type] || '?';
}

// Select layer
function selectLayer(index, path) {
    // Toggle selection if clicking the same layer
    if (selectedLayerIndex === index) {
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
    
    selectedLayerIndex = index;
    selectedLayerPath = path;
    removeLayerBtn.disabled = false;
    
    // Colors are now shown globally, no need to filter by layer
    // Keep selection for layer deletion functionality
}

// Clear layer selection
function clearLayerSelection() {
    // Remove selection
    document.querySelectorAll('.layer-item').forEach(item => {
        item.classList.remove('selected');
    });
    
    selectedLayerIndex = null;
    selectedLayerPath = null;
    removeLayerBtn.disabled = true;
}

// Add layer
function showAddLayerModal() {
    addLayerModal.classList.add('show');
}

function hideAddLayerModal() {
    addLayerModal.classList.remove('show');
    addLayerForm.reset();
}

function handleAddLayer(event) {
    event.preventDefault();
    
    const layerType = parseInt(document.getElementById('layerType').value);
    const layerName = document.getElementById('layerName').value || 'Новый слой';
    
    const newLayer = createLayerTemplate(layerType, layerName);
    
    // Add layer to the beginning of layers array (will appear on top)
    lottieData.layers.unshift(newLayer);
    
    // Reload animation
    reloadAnimation();
    renderLayersTree();
    extractAndRenderColors();
    renderColorsList(); // Update colors list after adding layer
    hideAddLayerModal();
}

function createLayerTemplate(type, name) {
    const baseLayer = {
        ddd: 0,
        ind: lottieData.layers.length + 1,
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
        op: lottieData.op || 60,
        st: 0,
        bm: 0
    };
    
    switch (type) {
        case 0: // Solid
            baseLayer.sw = lottieData.w || 512;
            baseLayer.sh = lottieData.h || 512;
            baseLayer.sc = '#ffffff';
            break;
        case 2: // Group
            baseLayer.shapes = [];
            break;
        case 4: // Shape
            baseLayer.shapes = [];
            break;
    }
    
    return baseLayer;
}

// Remove layer
function handleRemoveLayer() {
    if (selectedLayerIndex === null || !lottieData || !lottieData.layers) {
        return;
    }
    
    if (lottieData.layers.length <= 1) {
        alert('Нельзя удалить последний слой');
        return;
    }
    
    if (confirm('Вы уверены, что хотите удалить этот слой?')) {
        lottieData.layers.splice(selectedLayerIndex, 1);
        
        // Reload animation
        reloadAnimation();
        renderLayersTree();
        extractAndRenderColors(); // This will update colors list
        selectedLayerIndex = null;
        selectedLayerPath = null;
        removeLayerBtn.disabled = true;
    }
}

// Reload animation with updated data
function reloadAnimation() {
    // #region agent log
    fetch('http://127.0.0.1:7243/ingest/74a8478c-ed59-44f3-8985-dc546978607f',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'app.js:291',message:'reloadAnimation started',data:{hasAnimation:!!lottieAnimation,hasAssets:!!lottieData?.assets,assetsCount:lottieData?.assets?.length||0},timestamp:Date.now(),sessionId:'debug-session',runId:'run3',hypothesisId:'C'})}).catch(()=>{});
    // #endregion
    
    if (lottieAnimation) {
        const wasPlaying = !lottieAnimation.isPaused;
        const currentFrame = lottieAnimation.currentFrame || 0;
        const currentSpeed = lottieAnimation.playSpeed || 1;
        
        // #region agent log
        fetch('http://127.0.0.1:7243/ingest/74a8478c-ed59-44f3-8985-dc546978607f',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'app.js:297',message:'Animation state before destroy',data:{wasPlaying,currentFrame,currentSpeed},timestamp:Date.now(),sessionId:'debug-session',runId:'run3',hypothesisId:'C'})}).catch(()=>{});
        // #endregion
        
        // Completely destroy and clear
        try {
            lottieAnimation.destroy();
        } catch (e) {
            console.warn('Error destroying animation:', e);
            // #region agent log
            fetch('http://127.0.0.1:7243/ingest/74a8478c-ed59-44f3-8985-dc546978607f',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'app.js:304',message:'Error destroying animation',data:{error:e.message},timestamp:Date.now(),sessionId:'debug-session',runId:'run3',hypothesisId:'C'})}).catch(()=>{});
            // #endregion
        }
        lottieAnimation = null;
        
        // Clear container completely
        while (animationContainer.firstChild) {
            animationContainer.removeChild(animationContainer.firstChild);
        }
        
        // Create a deep copy of the data to ensure lottie-web picks up changes
        // This is crucial - lottie-web may cache references to the original object
        const animationDataCopy = JSON.parse(JSON.stringify(lottieData));
        
        // #region agent log
        fetch('http://127.0.0.1:7243/ingest/74a8478c-ed59-44f3-8985-dc546978607f',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'app.js:368',message:'Created deep copy',data:{hasAssets:!!animationDataCopy.assets,assetsCount:animationDataCopy.assets?.length||0},timestamp:Date.now(),sessionId:'debug-session',runId:'run3',hypothesisId:'C'})}).catch(()=>{});
        // #endregion
        
        // Force assets reload by modifying asset IDs and updating layer references
        // lottie-web caches assets by ID, so we need to change IDs to force reload
        const assetIdMap = new Map(); // Map old ID -> new ID
        if (animationDataCopy.assets && Array.isArray(animationDataCopy.assets)) {
            const timestamp = Date.now();
            animationDataCopy.assets.forEach((asset, index) => {
                const oldId = asset.id;
                const newId = `${oldId}_${timestamp}_${index}`;
                assetIdMap.set(oldId, newId);
                asset.id = newId;
                // #region agent log
                fetch('http://127.0.0.1:7243/ingest/74a8478c-ed59-44f3-8985-dc546978607f',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'app.js:375',message:'Modified asset ID',data:{assetIndex:index,oldId,newId},timestamp:Date.now(),sessionId:'debug-session',runId:'run3',hypothesisId:'D'})}).catch(()=>{});
                // #endregion
            });
            
            // Update all layer references to use new asset IDs
            if (animationDataCopy.layers && Array.isArray(animationDataCopy.layers)) {
                animationDataCopy.layers.forEach((layer, layerIndex) => {
                    if (layer.refId && assetIdMap.has(layer.refId)) {
                        const oldRefId = layer.refId;
                        layer.refId = assetIdMap.get(oldRefId);
                        // #region agent log
                        fetch('http://127.0.0.1:7243/ingest/74a8478c-ed59-44f3-8985-dc546978607f',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'app.js:385',message:'Updated layer refId',data:{layerIndex,layerName:layer.nm,oldRefId,newRefId:layer.refId},timestamp:Date.now(),sessionId:'debug-session',runId:'run3',hypothesisId:'D'})}).catch(()=>{});
                        // #endregion
                    }
                });
            }
        }
        
        // Recreate animation with new data
        // Use rendererSettings to potentially help with cache issues
        lottieAnimation = lottie.loadAnimation({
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
        
        // Restore original asset IDs in lottieData to keep data consistent for future edits
        // But keep new IDs in the copy that's used by the animation
        if (lottieData.assets && Array.isArray(lottieData.assets)) {
            lottieData.assets.forEach((asset, index) => {
                if (animationDataCopy.assets[index] && assetIdMap.has(asset.id)) {
                    // Store mapping for future reference
                    asset._lastNewId = animationDataCopy.assets[index].id;
                }
            });
        }
        
        // #region agent log
        fetch('http://127.0.0.1:7243/ingest/74a8478c-ed59-44f3-8985-dc546978607f',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'app.js:323',message:'Animation recreated',data:{hasAnimation:!!lottieAnimation},timestamp:Date.now(),sessionId:'debug-session',runId:'run3',hypothesisId:'C'})}).catch(()=>{});
        // #endregion
        
        // Wait for animation to be ready, then restore state
        const restoreState = () => {
            if (currentFrame > 0) {
                lottieAnimation.goToAndStop(currentFrame, true);
            }
            lottieAnimation.setSpeed(currentSpeed);
            
            if (wasPlaying) {
                lottieAnimation.play();
                playPauseBtn.textContent = '⏸ Пауза';
            }
            // #region agent log
            fetch('http://127.0.0.1:7243/ingest/74a8478c-ed59-44f3-8985-dc546978607f',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'app.js:401',message:'State restored',data:{frame:lottieAnimation.currentFrame,speed:lottieAnimation.playSpeed,playing:!lottieAnimation.isPaused,isLoaded:lottieAnimation.isLoaded},timestamp:Date.now(),sessionId:'debug-session',runId:'run3',hypothesisId:'C'})}).catch(()=>{});
            // #endregion
        };
        
        // Wait for animation to be fully loaded before restoring state
        // This is critical for assets to be properly rendered
        const waitForLoad = () => {
            if (lottieAnimation && lottieAnimation.isLoaded) {
                // Additional delay to ensure assets are rendered
                setTimeout(() => {
                    restoreState();
                }, 100);
            } else {
                // Keep checking until loaded
                setTimeout(waitForLoad, 50);
            }
        };
        
        // Try to use DOMLoaded event first
        if (lottieAnimation.addEventListener) {
            lottieAnimation.addEventListener('DOMLoaded', () => {
                // #region agent log
                fetch('http://127.0.0.1:7243/ingest/74a8478c-ed59-44f3-8985-dc546978607f',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'app.js:418',message:'DOMLoaded event fired',data:{isLoaded:lottieAnimation.isLoaded},timestamp:Date.now(),sessionId:'debug-session',runId:'run3',hypothesisId:'C'})}).catch(()=>{});
                // #endregion
                setTimeout(restoreState, 150);
            });
        }
        
        // Fallback - wait for load with polling
        waitForLoad();
    }
}

// Save file
function handleSave() {
    if (!lottieData) {
        alert('Нет данных для сохранения');
        return;
    }
    
    const jsonString = JSON.stringify(lottieData, null, 2);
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

// Animation controls
function togglePlayPause() {
    if (!lottieAnimation) return;
    
    if (lottieAnimation.isPaused) {
        lottieAnimation.play();
        playPauseBtn.textContent = '⏸ Пауза';
    } else {
        lottieAnimation.pause();
        playPauseBtn.textContent = '▶ Воспроизвести';
    }
}

function handleSpeedChange() {
    if (!lottieAnimation) return;
    lottieAnimation.setSpeed(parseFloat(speedInput.value));
}

// Update controls state
function updateControlsState(enabled) {
    saveBtn.disabled = !enabled;
    playPauseBtn.disabled = !enabled;
    speedInput.disabled = !enabled;
    addLayerBtn.disabled = !enabled;
    removeLayerBtn.disabled = !enabled || selectedLayerIndex === null;
}

// Color extraction and management
function extractAndRenderColors() {
    // Temporary array to collect all color occurrences
    const allColorOccurrences = [];
    colorsMap = new Map();
    
    // #region agent log
    fetch('http://127.0.0.1:7243/ingest/74a8478c-ed59-44f3-8985-dc546978607f',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'app.js:525',message:'extractAndRenderColors started',data:{layersCount:lottieData?.layers?.length||0,hasAssets:!!lottieData?.assets,assetsCount:lottieData?.assets?.length||0},timestamp:Date.now(),sessionId:'debug-session',runId:'run2',hypothesisId:'C'})}).catch(()=>{});
    // #endregion
    
    if (!lottieData) {
        colorsList.innerHTML = '<p class="empty-message">Нет цветов для отображения</p>';
        return;
    }
    
    // Helper function to add color occurrence
    const addColorOccurrence = (colorHex, colorData) => {
        // Use hex color as unique key (normalized to lowercase)
        const colorKey = colorHex.toLowerCase();
        
        if (!colorsMap.has(colorKey)) {
            // Create new grouped color entry
            colorsMap.set(colorKey, {
                colorKey: colorKey,
                color: colorHex,
                occurrences: []
            });
        }
        
        // Add this occurrence to the group
        colorsMap.get(colorKey).occurrences.push(colorData);
    };
    
    // Extract colors from assets (compositions/pre-comps)
    if (lottieData.assets && Array.isArray(lottieData.assets)) {
        lottieData.assets.forEach((asset, assetIndex) => {
            if (asset.layers && Array.isArray(asset.layers)) {
                asset.layers.forEach((layer, layerIndex) => {
                    // Solid layer colors in assets
                    if (layer.ty === 0 && layer.sc) {
                        const color = normalizeColor(layer.sc);
                        addColorOccurrence(color, {
                            id: `asset-${assetIndex}-solid-${layerIndex}`,
                            type: 'solid',
                            color: color,
                            location: `Asset: ${asset.nm || asset.id} > ${layer.nm || `Слой ${layerIndex + 1}`}`,
                            path: ['assets', assetIndex, 'layers', layerIndex, 'sc'],
                            originalFormat: typeof layer.sc === 'string' ? 'hex' : 'rgb',
                            layerIndex: `asset-${assetIndex}-${layerIndex}`,
                            isAsset: true,
                            assetIndex: assetIndex
                        });
                    }
                    
                    // Colors in shapes within assets
                    if (layer.shapes && Array.isArray(layer.shapes)) {
                        extractColorsFromShapes(layer.shapes, layerIndex, `${asset.nm || asset.id} > ${layer.nm || `Слой ${layerIndex + 1}`}`, [], assetIndex, true, addColorOccurrence);
                    }
                });
            }
        });
    }
    
    // Extract colors from main layers
    if (lottieData.layers && Array.isArray(lottieData.layers)) {
        lottieData.layers.forEach((layer, layerIndex) => {
            // Solid layer colors
            if (layer.ty === 0 && layer.sc) {
                const color = normalizeColor(layer.sc);
                addColorOccurrence(color, {
                    id: `solid-${layerIndex}`,
                    type: 'solid',
                    color: color,
                    location: `Слой: ${layer.nm || `Слой ${layerIndex + 1}`}`,
                    path: ['layers', layerIndex, 'sc'],
                    originalFormat: typeof layer.sc === 'string' ? 'hex' : 'rgb',
                    layerIndex: layerIndex,
                    isAsset: false
                });
            }
            
            // Colors in shapes
            if (layer.shapes && Array.isArray(layer.shapes)) {
                extractColorsFromShapes(layer.shapes, layerIndex, layer.nm || `Слой ${layerIndex + 1}`, [], null, false, addColorOccurrence);
            }
            
            // Handle nested layers in pre-comp layers (layers that have their own layers array)
            // This is different from assets - these are inline pre-comps
            if (layer.layers && Array.isArray(layer.layers)) {
                layer.layers.forEach((nestedLayer, nestedLayerIndex) => {
                    // Solid layer colors in nested layers
                    if (nestedLayer.ty === 0 && nestedLayer.sc) {
                        const color = normalizeColor(nestedLayer.sc);
                        addColorOccurrence(color, {
                            id: `precomp-${layerIndex}-solid-${nestedLayerIndex}`,
                            type: 'solid',
                            color: color,
                            location: `Pre-comp: ${layer.nm || `Слой ${layerIndex + 1}`} > ${nestedLayer.nm || `Слой ${nestedLayerIndex + 1}`}`,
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
                            `${layer.nm || `Слой ${layerIndex + 1}`} > ${nestedLayer.nm || `Слой ${nestedLayerIndex + 1}`}`, 
                            [], 
                            null, 
                            false, 
                            addColorOccurrence,
                            layerIndex // Pass parent layer index for path building
                        );
                    }
                });
            }
        });
    }
    
    // Convert Map to array and sort by usage count (most used first)
    colorsData = Array.from(colorsMap.values()).map((group, index) => ({
        id: `color-group-${index}`,
        colorKey: group.colorKey,
        color: group.color,
        count: group.occurrences.length,
        occurrences: group.occurrences
    })).sort((a, b) => b.count - a.count);
    
    // Debug: log all found colors
    console.log('Found unique colors:', colorsData.length);
    colorsData.forEach((cd, idx) => {
        console.log(`Color ${idx}: ${cd.color} (used ${cd.count} times)`);
    });
    
    // Update colors list
    renderColorsList();
    
    // #region agent log
    fetch('http://127.0.0.1:7243/ingest/74a8478c-ed59-44f3-8985-dc546978607f',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'app.js:625',message:'extractAndRenderColors finished',data:{uniqueColors:colorsData.length,totalOccurrences:colorsData.reduce((sum,cd)=>sum+cd.count,0)},timestamp:Date.now(),sessionId:'debug-session',runId:'run2',hypothesisId:'A'})}).catch(()=>{});
    // #endregion
}

function extractColorsFromShapes(shapes, layerIndex, layerName, parentPath = [], assetIndex = null, isAsset = false, addColorOccurrence, parentLayerIndex = null) {
    shapes.forEach((shape, shapeIndex) => {
        const currentPath = [...parentPath, shapeIndex];
        
        // Build path correctly for any nesting level
        // parentPath contains indices of parent groups, e.g., [0, 1] means shapes[0].it[1]
        const buildPath = (index) => {
            let path;
            
            if (isAsset && assetIndex !== null) {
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
                path.push(index, 'c');
            } else {
                // Navigate through parent groups
                // First add the first parent group index
                path.push(parentPath[0]);
                
                // Then for each subsequent parent, add 'it' and the index
                for (let i = 1; i < parentPath.length; i++) {
                    path.push('it', parentPath[i]);
                }
                
                // Finally add 'it', current index, and 'c'
                path.push('it', index, 'c');
            }
            
            return path;
        };
        
        // Fill color
        if (shape.ty === 'fl' && shape.c) {
            const color = extractColorFromProperty(shape.c);
            if (color && addColorOccurrence) {
                const fullPath = buildPath(shapeIndex);
                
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
            const color = extractColorFromProperty(shape.c);
            if (color && addColorOccurrence) {
                const fullPath = buildPath(shapeIndex);
                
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

function extractColorFromProperty(colorProp) {
    if (!colorProp) return null;
    
    // Static color: { a: 0, k: [R, G, B] }
    if (colorProp.a === 0 && Array.isArray(colorProp.k) && colorProp.k.length >= 3) {
        const [r, g, b] = colorProp.k;
        return rgbToHex(Math.round(r * 255), Math.round(g * 255), Math.round(b * 255));
    }
    
    // Keyframe animation: { a: 1, k: [{ s: [R, G, B], ... }, ...] }
    if (colorProp.a === 1 && Array.isArray(colorProp.k) && colorProp.k.length > 0) {
        const firstKeyframe = colorProp.k[0];
        if (firstKeyframe.s && Array.isArray(firstKeyframe.s) && firstKeyframe.s.length >= 3) {
            const [r, g, b] = firstKeyframe.s;
            return rgbToHex(Math.round(r * 255), Math.round(g * 255), Math.round(b * 255));
        }
    }
    
    return null;
}

function normalizeColor(color) {
    if (typeof color === 'string') {
        // Already in hex format
        return color.startsWith('#') ? color : `#${color}`;
    }
    // Assume it's RGB array [R, G, B] in 0-1 range
    if (Array.isArray(color) && color.length >= 3) {
        return rgbToHex(Math.round(color[0] * 255), Math.round(color[1] * 255), Math.round(color[2] * 255));
    }
    return '#000000';
}

function rgbToHex(r, g, b) {
    return '#' + [r, g, b].map(x => {
        const hex = x.toString(16);
        return hex.length === 1 ? '0' + hex : hex;
    }).join('');
}

function hexToRgb(hex) {
    const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
    return result ? {
        r: parseInt(result[1], 16),
        g: parseInt(result[2], 16),
        b: parseInt(result[3], 16)
    } : null;
}

function renderColorsList() {
    colorsList.innerHTML = '';
    
    // Reset header to default
    const panelHeader = document.querySelector('.colors-panel .panel-header h2');
    if (panelHeader) {
        panelHeader.textContent = 'Цвета';
    }
    
    if (colorsData.length === 0) {
        colorsList.innerHTML = '<p class="empty-message">Цвета не найдены</p>';
        return;
    }
    
    // Render all unique colors with their usage count
    colorsData.forEach((colorGroup, index) => {
        const colorItem = document.createElement('div');
        colorItem.className = 'color-item';
        
        // Get count text with proper pluralization
        const countText = colorGroup.count === 1 
            ? 'используется 1 раз' 
            : `используется ${colorGroup.count} раз`;
        
        // Show first few locations (up to 3)
        const locationsPreview = colorGroup.occurrences
            .slice(0, 3)
            .map(occ => occ.location)
            .join(', ');
        const moreText = colorGroup.occurrences.length > 3 
            ? ` и еще ${colorGroup.occurrences.length - 3}...` 
            : '';
        
        colorItem.innerHTML = `
            <input type="color" 
                   class="color-input" 
                   value="${colorGroup.color}" 
                   data-color-key="${colorGroup.colorKey}"
                   title="Изменить цвет везде">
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

function handleColorChange(colorKey, newHexColor) {
    // Find color group by colorKey
    const colorGroup = colorsData.find(cg => cg.colorKey === colorKey);
    if (!colorGroup) {
        console.error('Color group not found for key:', colorKey);
        return;
    }
    
    const newColorKey = newHexColor.toLowerCase();
    const rgb = hexToRgb(newHexColor);
    
    if (!rgb) {
        console.error('Invalid hex color:', newHexColor);
        return;
    }
    
    const normalizedRgb = [rgb.r / 255, rgb.g / 255, rgb.b / 255];
    let updatedCount = 0;
    
    // Update all occurrences of this color
    colorGroup.occurrences.forEach((occurrence) => {
        const path = occurrence.path;
        let target = lottieData;
        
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
    const existingGroup = colorsData.find(cg => cg.colorKey === newColorKey && cg.colorKey !== colorKey);
    
    if (existingGroup) {
        // Merge occurrences into existing group
        existingGroup.occurrences.push(...colorGroup.occurrences);
        existingGroup.count = existingGroup.occurrences.length;
        
        // Remove old group
        const oldGroupIndex = colorsData.findIndex(cg => cg.colorKey === colorKey);
        if (oldGroupIndex !== -1) {
            colorsData.splice(oldGroupIndex, 1);
        }
        
        // Update colorsMap
        colorsMap.delete(colorKey);
        colorsMap.set(newColorKey, {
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
        colorsMap.delete(colorKey);
        colorsMap.set(newColorKey, {
            colorKey: newColorKey,
            color: newHexColor,
            occurrences: colorGroup.occurrences
        });
    }
    
    console.log(`Updated ${updatedCount} occurrences of color ${colorKey} to ${newHexColor}`);
    
    // Update display
    const colorInputs = colorsList.querySelectorAll('.color-input');
    colorInputs.forEach(input => {
        const inputColorKey = input.getAttribute('data-color-key');
        if (inputColorKey === colorKey || inputColorKey === newColorKey) {
            // Update the input value
            input.value = newHexColor;
            // Update the color value display
            const colorItem = input.closest('.color-item');
            const colorName = colorItem.querySelector('.color-name');
            if (colorName) {
                colorName.textContent = newHexColor.toUpperCase();
            }
        }
    });
    
    // Reload animation to show changes
    reloadAnimation();
    
    // Update the display in colors list
    renderColorsList();
}

// Color picker functions
function openColorPicker(colorKey, currentColor, count) {
    currentColorKey = colorKey;
    currentColorValue = currentColor;
    
    // Set initial values
    colorPickerInput.value = currentColor;
    colorPickerHex.value = currentColor.toUpperCase();
    updateColorPickerPreview(currentColor);
    
    // Update count text
    const countText = count === 1 
        ? 'используется 1 раз' 
        : `используется ${count} раз`;
    colorPickerCount.textContent = countText;
    
    // Show modal
    colorPickerModal.classList.add('show');
}

function closeColorPicker() {
    colorPickerModal.classList.remove('show');
    currentColorKey = null;
    currentColorValue = null;
}

function updateColorPickerPreview(hexColor) {
    colorPickerSwatch.style.backgroundColor = hexColor;
    colorPickerHex.value = hexColor.toUpperCase();
}

function applyColorChange() {
    if (!currentColorKey) return;
    
    const newColor = colorPickerInput.value;
    
    // Validate hex input if it was manually entered
    if (!/^#[0-9A-Fa-f]{6}$/.test(newColor)) {
        alert('Неверный формат HEX цвета. Используйте формат #RRGGBB');
        return;
    }
    
    handleColorChange(currentColorKey, newColor);
    closeColorPicker();
}
