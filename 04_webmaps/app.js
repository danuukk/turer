const loadingElement = document.getElementById('loading');
const infoElement = document.getElementById('info');
const byId = (id) => document.getElementById(id);

if (typeof ol === 'undefined' || !ol.source || !ol.source.GeoTIFF) {
  if (loadingElement) loadingElement.textContent = 'Ошибка: OpenLayers или GeoTIFF не загрузился.';
  throw new Error('OpenLayers или GeoTIFF источник не загружен');
}

const map = new ol.Map({
  target: 'map',
  layers: [new ol.layer.Tile({ source: new ol.source.OSM() })],
  view: new ol.View({ center: ol.proj.fromLonLat([56.0, 54.74]), zoom: 7 })
});

let currentLayer = null;
let geoTiffLayer1 = null;
let geoTiffLayer2 = null;
let geoTiffLayer4 = null;
let geoTiffLayer5 = null;
let geojsonLayer = null;       // 3.geojson
let classGeojsonLayer = null;  // 2.geojson
let pointsLayer = null;
let linesLayer = null;
let polygonsLayer = null;
let satelliteLayer = null;
let topoLayer = null;
let heatLayer = null;
let graticuleLayer = null;
let brightOn = false;
let contrastOn = false;

function updateInfo(message) {
  if (infoElement) infoElement.innerHTML = '<h4>GeoTIFF Viewer</h4>' + (message || 'Готово');
}

function setActiveButton(buttonId) {
  // Не сбрасываем подсветку векторных переключателей: их слои могут оставаться на карте.
  document.querySelectorAll('.layer-controls button').forEach(button => {
    if (!['togglePoints', 'toggleLines', 'togglePolygons'].includes(button.id)) button.classList.remove('active');
  });
  const button = byId(buttonId);
  if (button) button.classList.add('active');
}

function toggleVectorButton(buttonId, active) {
  const button = byId(buttonId);
  if (button) button.classList.toggle('active', active);
}

function removeCurrentLayer() {
  if (currentLayer) {
    map.removeLayer(currentLayer);
    currentLayer = null;
  }
}

function showLayer(layer, buttonId, name) {
  removeCurrentLayer();

  // Показываем легенду только для геологического слоя.
  setGeologyLegend(buttonId === 'layer2');

  if (layer) {
    map.addLayer(layer);
    currentLayer = layer;

    const slider = byId('opacitySlider');

    if (slider && typeof layer.setOpacity === 'function') {
      layer.setOpacity(Number(slider.value) / 100);
    }
  }

  setActiveButton(buttonId);
  updateInfo('Активный слой: ' + name);
}

function removeAllVectorLayers() {
  [
    ['pointsLayer', pointsLayer, 'togglePoints'],
    ['linesLayer', linesLayer, 'toggleLines'],
    ['polygonsLayer', polygonsLayer, 'togglePolygons']
  ].forEach(([key, layer, buttonId]) => {
    if (layer) map.removeLayer(layer);
    toggleVectorButton(buttonId, false);
  });
  pointsLayer = linesLayer = polygonsLayer = null;
  updateInfo('Векторные слои очищены');
}

function fitExtent(extent, maxZoom = 16) {
  if (extent && extent.length === 4 && extent.every(Number.isFinite) && extent[0] !== Infinity) {
    map.getView().fit(extent, { padding: [70, 70, 70, 70], maxZoom, duration: 900 });
  }
}

async function fitToGeoTIFF(source, layerName) {
  try {
    let attempts = 0;

    // Ждём, пока GeoTIFF загрузится.
    while (source.getState() !== 'ready') {
      if (source.getState() === 'error' || attempts++ > 40) {
        throw new Error('Источник GeoTIFF не загрузился');
      }

      await new Promise(resolve => setTimeout(resolve, 350));
    }

    // В OpenLayers getView() возвращает Promise.
    const viewOptions = await source.getView();

    if (!viewOptions || !viewOptions.extent) {
      throw new Error('Не удалось получить границы снимка');
    }

    const extent = viewOptions.extent;

    if (!extent.every(Number.isFinite)) {
      throw new Error('Некорректные координаты снимка');
    }

    // Приближаемся к территории снимка.
    map.getView().fit(extent, {
      padding: [70, 70, 70, 70],
      maxZoom: 18,
      duration: 900
    });

    console.log('Границы снимка получены:', layerName, extent);
    return true;

  } catch (error) {
    console.error('Ошибка приближения к ' + layerName + ':', error);
    return false;
  }
}

async function createGeoTiffLayer(url, bands = [1, 2, 3], options = {}) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Файл ${url} не найден (${response.status})`);
  const source = new ol.source.GeoTIFF({
    sources: [{ url, bands, ...(options.source || {}) }],
    normalize: options.normalize !== false,
    wrapX: options.wrapX
  });
  const layer = new ol.layer.WebGLTile({ source, opacity: options.opacity ?? 0.9 });
  await fitToGeoTIFF(source, url);
  return layer;
}

async function activateGeoTiff(variableName, url, buttonId, label, bands = [1, 2, 3], options = {}) {
  try {
    removeCurrentLayer();
    updateInfo('Загрузка ' + url + '…');
    if (!window[variableName]) window[variableName] = await createGeoTiffLayer(url, bands, options);
    const layer = window[variableName];
    showLayer(layer, buttonId, label);
    fitToGeoTIFF(layer.getSource(), url);
    if (loadingElement) loadingElement.style.display = 'none';
  } catch (error) {
    console.error(error);
    updateInfo('Ошибка загрузки ' + url + ': ' + error.message);
    if (loadingElement) loadingElement.textContent = error.message;
  }
}

// Растровые слои — имена файлов оставлены без изменений.
async function loadLayer1() {
  try {
    removeCurrentLayer(); updateInfo('Загрузка my1_rgb_fixed.tif…');
    if (!geoTiffLayer1) geoTiffLayer1 = await createGeoTiffLayer('my1_rgb_fixed.tif', [1, 2, 3], { opacity: 0.9 });
    showLayer(geoTiffLayer1, 'layer1', 'Снимок БПЛА (my1_rgb_fixed.tif)');
    fitToGeoTIFF(geoTiffLayer1.getSource(), 'my1_rgb_fixed.tif');
    if (loadingElement) loadingElement.style.display = 'none';
  } catch (e) { console.error(e); updateInfo('Ошибка my1_rgb_fixed.tif: ' + e.message); if (loadingElement) loadingElement.textContent = e.message; }
}
async function loadLayer3() {
  try {
    removeCurrentLayer(); updateInfo('Загрузка Landsat.tif…');
    if (!geoTiffLayer2) geoTiffLayer2 = await createGeoTiffLayer('Landsat.tif');
    showLayer(geoTiffLayer2, 'layer3', 'Landsat.tif'); fitToGeoTIFF(geoTiffLayer2.getSource(), 'Landsat.tif');
  } catch (e) { console.error(e); updateInfo('Ошибка Landsat.tif: ' + e.message); }
}
async function loadLayer4() {
  try {
    removeCurrentLayer(); updateInfo('Загрузка Sentinal.tif…');
    if (!geoTiffLayer4) geoTiffLayer4 = await createGeoTiffLayer('Sentinal.tif');
    showLayer(geoTiffLayer4, 'layer4', 'Sentinal.tif'); fitToGeoTIFF(geoTiffLayer4.getSource(), 'Sentinal.tif');
  } catch (e) { console.error(e); updateInfo('Ошибка Sentinal.tif: ' + e.message); }
}
async function loadLayer5() {
  try {
    removeCurrentLayer(); updateInfo('Загрузка Umbra3.tif…');
    if (!geoTiffLayer5) geoTiffLayer5 = await createGeoTiffLayer('Umbra3.tif', [1, 2, 3], { source: { min: 0, max: 255 }, normalize: true, wrapX: false, opacity: 1 });
    showLayer(geoTiffLayer5, 'layer5', 'Umbra3.tif'); fitToGeoTIFF(geoTiffLayer5.getSource(), 'Umbra3.tif');
  } catch (e) { console.error(e); updateInfo('Ошибка Umbra3.tif: ' + e.message); }
}

// Тематическая раскраска 2.geojson по полю class.
function geojsonStyleByClass(feature) {
  const colors = {
    N: '#e5dc91',
    O: '#c8bd7d',
    P2KZ: '#e9d09e',
    P2T: '#e8c99e',
    P2U: '#dfb77d'
  };

  const tip = String(feature.get('tip') ?? '').trim();
  const fillColor = colors[tip.toUpperCase()] || '#cccccc';

  return new ol.style.Style({
    stroke: new ol.style.Stroke({
      color: '#655b48',
      width: 1
    }),

    fill: new ol.style.Fill({
      color: fillColor
    }),

    text: new ol.style.Text({
      text: tip,
      font: 'bold 13px Georgia',
      fill: new ol.style.Fill({
        color: '#30291f'
      }),
      stroke: new ol.style.Stroke({
        color: '#f5e8ce',
        width: 2
      }),
      overflow: true
    })
  });
}
function createGeologyLegend() {
  let legend = document.getElementById('geologyLegend');

  if (legend) return legend;

  legend = document.createElement('div');
  legend.id = 'geologyLegend';

  Object.assign(legend.style, {
    position: 'absolute',
    top: '15px',
    right: '15px',
    zIndex: '1000',
    background: 'rgba(255,255,255,0.94)',
    padding: '14px 18px',
    border: '1px solid #82765f',
    borderRadius: '6px',
    boxShadow: '0 2px 8px rgba(0,0,0,0.2)',
    fontFamily: 'Georgia, serif',
    color: '#30291f',
    minWidth: '155px',
    display: 'none'
  });

  legend.innerHTML = `
    <div style="font-weight:bold; font-size:16px; margin-bottom:12px;">
      Геологическая легенда
    </div>

    ${[
      ['N', '#e5dc91'],
      ['O', '#c8bd7d'],
      ['P2kz', '#e9d09e'],
      ['p2t', '#e8c99e'],
      ['P2U', '#dfb77d']
    ].map(([name, color]) => `
      <div style="display:flex; align-items:center; gap:9px; margin:7px 0;">
        <span style="
          width:21px;
          height:17px;
          background:${color};
          border:1px solid #655b48;
          display:inline-block;
        "></span>
        <span style="font-size:14px;">${name}</span>
      </div>
    `).join('')}
  `;

  map.getTargetElement().appendChild(legend);

  return legend;
}

function setGeologyLegend(visible) {
  const legend = createGeologyLegend();
  legend.style.display = visible ? 'block' : 'none';
}

async function loadLayer2() {
  try {
    removeCurrentLayer(); updateInfo('Загрузка 2.geojson…');
    if (!classGeojsonLayer) {
      const response = await fetch('2.geojson');
      if (!response.ok) throw new Error('Файл 2.geojson не найден (' + response.status + ')');
      const source = new ol.source.Vector({
        url: '2.geojson',
        format: new ol.format.GeoJSON({ dataProjection: 'EPSG:3857', featureProjection: 'EPSG:3857' })
      });
      classGeojsonLayer = new ol.layer.Vector({ source, style: geojsonStyleByClass });
      source.once('featuresloadend', () => fitExtent(source.getExtent(), 16));
    }
    showLayer(classGeojsonLayer, 'layer2', '2.geojson — классы и подписи');
    const source = classGeojsonLayer.getSource();
    if (source.getState && source.getState() === 'ready') fitExtent(source.getExtent(), 16);
    else source.once('change', () => { if (source.getState() === 'ready') fitExtent(source.getExtent(), 16); });
  } catch (e) { console.error(e); updateInfo('Ошибка 2.geojson: ' + e.message); }
}

// Слой 3.geojson сохранён отдельной кнопкой, чтобы не потерять прежнюю геологию.
async function loadLayer9() {
  try {
    removeCurrentLayer(); updateInfo('Загрузка 3.geojson…');
    if (!geojsonLayer) {
      const response = await fetch('3.geojson');
      if (!response.ok) throw new Error('Файл 3.geojson не найден (' + response.status + ')');
      const source = new ol.source.Vector({ url: '3.geojson', format: new ol.format.GeoJSON() });
      geojsonLayer = new ol.layer.Vector({ source, style: makeGeojson3Style() });
      source.once('featuresloadend', () => fitExtent(source.getExtent(), 15));
    }
    showLayer(geojsonLayer, 'layer9', '3.geojson — геологический слой');
    const source = geojsonLayer.getSource();
    source.once('change', () => { if (source.getState() === 'ready') fitExtent(source.getExtent(), 15); });
  } catch (e) { console.error(e); updateInfo('Ошибка 3.geojson: ' + e.message); }
}

// Звёздочки, пунктир и точечная граница.
async function togglePoints() {
  try {
    if (pointsLayer) { map.removeLayer(pointsLayer); pointsLayer = null; toggleVectorButton('togglePoints', false); return; }
    const response = await fetch('points.geojson'); if (!response.ok) throw new Error('points.geojson не найден');
    const source = new ol.source.Vector({ url: 'points.geojson', format: new ol.format.GeoJSON() });
    pointsLayer = new ol.layer.Vector({ source, style: new ol.style.Style({ image: new ol.style.RegularShape({
      points: 5, radius: 12, radius2: 5, fill: new ol.style.Fill({ color: 'gold' }),
      stroke: new ol.style.Stroke({ color: '#e91e63', width: 2 })
    }) }) });
    map.addLayer(pointsLayer); toggleVectorButton('togglePoints', true);
  } catch (e) { console.error(e); updateInfo('Ошибка точек: ' + e.message); }
}
async function toggleLines() {
  try {
    if (linesLayer) { map.removeLayer(linesLayer); linesLayer = null; toggleVectorButton('toggleLines', false); return; }
    const response = await fetch('lines.geojson'); if (!response.ok) throw new Error('lines.geojson не найден');
    const source = new ol.source.Vector({ url: 'lines.geojson', format: new ol.format.GeoJSON() });
    linesLayer = new ol.layer.Vector({ source, style: new ol.style.Style({ stroke: new ol.style.Stroke({ color: '#d50000', width: 3, lineDash: [12, 8], lineCap: 'round' }) }) });
    map.addLayer(linesLayer); toggleVectorButton('toggleLines', true);
  } catch (e) { console.error(e); updateInfo('Ошибка линий: ' + e.message); }
}

function hexToRgba(hex, alpha) {
  const value = hex.replace('#', '');
  const r = parseInt(value.slice(0, 2), 16), g = parseInt(value.slice(2, 4), 16), b = parseInt(value.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}
function makePolygonStyle() {
  const fill = byId('fillColor')?.value || '#3f51b5';
  const stroke = byId('strokeColor')?.value || '#1b5e20';
  const opacity = Number(byId('fillOpacity')?.value ?? 35) / 100;
  const width = Number(byId('strokeWidth')?.value ?? 3);
  return new ol.style.Style({
    stroke: new ol.style.Stroke({ color: stroke, width, lineDash: [2, 6], lineCap: 'round' }),
    fill: new ol.style.Fill({ color: hexToRgba(fill, opacity) })
  });
}
function makeGeojson3Style() {
  return new ol.style.Style({
    stroke: new ol.style.Stroke({ color: '#ff5722', width: 4 }),
    fill: new ol.style.Fill({ color: 'rgba(255,87,34,0.3)' })
  });
}
function repaintPolygons() {
  if (polygonsLayer) polygonsLayer.setStyle(makePolygonStyle());
  if (geojsonLayer) geojsonLayer.setStyle(makePolygonStyle());
}
async function togglePolygons() {
  try {
    if (polygonsLayer) { map.removeLayer(polygonsLayer); polygonsLayer = null; toggleVectorButton('togglePolygons', false); return; }
    const response = await fetch('polygons.geojson'); if (!response.ok) throw new Error('polygons.geojson не найден');
    const source = new ol.source.Vector({ url: 'polygons.geojson', format: new ol.format.GeoJSON() });
    polygonsLayer = new ol.layer.Vector({ source, style: makePolygonStyle() });
    map.addLayer(polygonsLayer); toggleVectorButton('togglePolygons', true);
  } catch (e) { console.error(e); updateInfo('Ошибка полигонов: ' + e.message); }
}

// Дополнительные подложки и тепловая карта.
function loadLayer6() {
  if (!satelliteLayer) satelliteLayer = new ol.layer.Tile({ source: new ol.source.XYZ({
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    attributions: 'Tiles © Esri', maxZoom: 19
  }) });
  showLayer(satelliteLayer, 'layer6', 'Спутник Esri');
}
function loadLayer7() {
  if (!topoLayer) topoLayer = new ol.layer.Tile({ source: new ol.source.XYZ({
    url: 'https://{a-c}.tile.opentopomap.org/{z}/{x}/{y}.png', attributions: '© OpenTopoMap (CC-BY-SA)', maxZoom: 17
  }) });
  showLayer(topoLayer, 'layer7', 'OpenTopoMap');
}
function loadLayer8() {
  if (!heatLayer) {
    const source = new ol.source.Vector({ url: 'points.geojson', format: new ol.format.GeoJSON() });
    heatLayer = new ol.layer.Heatmap({ source, blur: 30, radius: 20 });
    source.once('featuresloadend', () => fitExtent(source.getExtent(), 16));
  }
  showLayer(heatLayer, 'layer8', 'Тепловая карта по points.geojson');
}

// Яркость, контрастность и координатная сетка.
function applyMapFilter() {
  const target = document.querySelector('#map .ol-layers');
  if (!target) return;
  const filters = [];
  if (brightOn) filters.push('brightness(1.4)');
  if (contrastOn) filters.push('contrast(1.6)');
  target.style.filter = filters.join(' ');
}
function setupButton(id, handler) { const el = byId(id); if (el) el.addEventListener('click', handler); }
setupButton('layer1', loadLayer1);
setupButton('layer2', loadLayer2);
setupButton('layer3', loadLayer3);
setupButton('layer4', loadLayer4);
setupButton('layer5', loadLayer5);
setupButton('layer6', loadLayer6);
setupButton('layer7', loadLayer7);
setupButton('layer8', loadLayer8);
setupButton('layer9', loadLayer9);
setupButton('togglePoints', togglePoints);
setupButton('toggleLines', toggleLines);
setupButton('togglePolygons', togglePolygons);
setupButton('clearVectors', removeAllVectorLayers);
setupButton('filter1', () => { brightOn = !brightOn; byId('filter1').classList.toggle('on', brightOn); applyMapFilter(); });
setupButton('filter2', () => { contrastOn = !contrastOn; byId('filter2').classList.toggle('on', contrastOn); applyMapFilter(); });
setupButton('toggleGrid', () => {
  if (graticuleLayer) { map.removeLayer(graticuleLayer); graticuleLayer = null; }
  else { graticuleLayer = new ol.layer.Graticule({ strokeStyle: new ol.style.Stroke({ color: 'rgba(0,0,0,.6)', width: 1, lineDash: [4, 4] }), showLabels: true, wrapX: false }); map.addLayer(graticuleLayer); }
  byId('toggleGrid').classList.toggle('on', !!graticuleLayer);
});

// Прозрачность выбранного слоя.
const opacitySlider = byId('opacitySlider');
const opacityValue = byId('opacityValue');
if (opacitySlider) opacitySlider.addEventListener('input', () => {
  if (opacityValue) opacityValue.textContent = opacitySlider.value;
  if (currentLayer && typeof currentLayer.setOpacity === 'function') currentLayer.setOpacity(Number(opacitySlider.value) / 100);
});
['fillColor', 'strokeColor', 'fillOpacity', 'strokeWidth'].forEach(id => {
  const el = byId(id); if (el) el.addEventListener('input', repaintPolygons);
});

// Всплывающее окно со всеми атрибутами выбранного векторного объекта.
const popupElement = byId('popup');
const popup = new ol.Overlay({ element: popupElement, positioning: 'bottom-center', offset: [0, -12], autoPan: { animation: { duration: 250 } } });
map.addOverlay(popup);
map.on('singleclick', evt => {
  const feature = map.forEachFeatureAtPixel(evt.pixel, f => f, { layerFilter: layer => layer instanceof ol.layer.Vector });
  if (!feature) { popup.setPosition(undefined); if (popupElement) popupElement.style.display = 'none'; return; }
  const props = feature.getProperties();
  if (popupElement) {
    popupElement.replaceChildren();
    const heading = document.createElement('b'); heading.textContent = 'Свойства объекта'; popupElement.appendChild(heading);
    Object.entries(props).forEach(([key, value]) => {
      if (key === 'geometry') return;
      const row = document.createElement('div'); row.className = 'popup-row';
      const strong = document.createElement('strong'); strong.textContent = key + ': ';
      row.append(strong, document.createTextNode(String(value ?? ''))); popupElement.appendChild(row);
    });
    popupElement.style.display = 'block';
  }
  popup.setPosition(evt.coordinate);
});
map.on('pointermove', evt => {
  if (evt.dragging) return;
  map.getTargetElement().style.cursor = map.hasFeatureAtPixel(evt.pixel) ? 'pointer' : '';
});

// Ссылки и переходы между страницами.
setupButton('openWiki', () => window.open('https://ru.wikipedia.org/wiki/Геология_Башкортостана', '_blank', 'noopener'));
setupButton('openInfo', () => { window.location.href = 'info.html'; });

// Координаты курсора, масштабная линейка и полноэкранный режим.
map.addControl(new ol.control.MousePosition({
  coordinateFormat: coordinate => 'Долгота: ' + coordinate[0].toFixed(5) + '  Широта: ' + coordinate[1].toFixed(5),
  projection: 'EPSG:4326', target: byId('mousePosition'), placeholder: 'наведите на карту'
}));
map.addControl(new ol.control.ScaleLine({ bar: true, text: true, minWidth: 120 }));
map.addControl(new ol.control.FullScreen());

// Первоначально показываем снимок БПЛА.
loadLayer1();
