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

// Close modal when clicking outside
window.addEventListener('click', (e) => {
    if (e.target === addLayerModal) {
        hideAddLayerModal();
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
    updateControlsState(true);
    selectedLayerIndex = null;
    selectedLayerPath = null;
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
        selectedLayerIndex = null;
        selectedLayerPath = null;
        removeLayerBtn.disabled = true;
    }
}

// Reload animation with updated data
function reloadAnimation() {
    if (lottieAnimation) {
        const wasPlaying = !lottieAnimation.isPaused;
        const currentFrame = lottieAnimation.currentFrame;
        
        lottieAnimation.destroy();
        animationContainer.innerHTML = '';
        
        lottieAnimation = lottie.loadAnimation({
            container: animationContainer,
            renderer: 'svg',
            loop: true,
            autoplay: false,
            animationData: lottieData
        });
        
        lottieAnimation.goToAndStop(currentFrame, true);
        if (wasPlaying) {
            lottieAnimation.play();
            playPauseBtn.textContent = '⏸ Пауза';
        }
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
