# Генерация карты map.html на Python с помощью folium
# Установка:  pip install folium
# Запуск:     python map.py   -> рядом появится map.html

import json
import folium

# 1. Читаем границы районов
with open("districts.geojson", encoding="utf-8") as f:
    districts = json.load(f)

# 2. Создаём карту с подложкой Esri
m = folium.Map(
    location=[55.0, 55.0],
    zoom_start=4,
    tiles="https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}",
    attr="Tiles &copy; Esri",
)

# 3. Группа слоёв "1. районы"
group = folium.FeatureGroup(name="1. районы")

for feature in districts["features"]:
    folium.GeoJson(
        feature,
        style_function=lambda x: {
            "color": "red",
            "fillColor": "red",
            "fillOpacity": 0.25,
            "weight": 3,
        },
        tooltip=feature["properties"]["name"],   # подсказка при наведении
    ).add_to(group)

group.add_to(m)

# 4. Приближаем карту ко всем районам
m.fit_bounds(group.get_bounds())

# 5. Переключатель слоёв
folium.LayerControl(position="topright", collapsed=True).add_to(m)

# 6. Сохраняем
m.save("map.html")
print("Готово: map.html")