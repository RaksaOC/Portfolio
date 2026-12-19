# 3D model credits (each model sits in its theme folder: `<theme>/models`)

| File | Theme | Author / source | License |
| --- | --- | --- | --- |
| futuristic/models/robot.glb (RobotExpressive) | Futuristic | Tomás Laulhé, via the three.js examples (mrdoob/three.js r174, examples/models/gltf) | CC0 |
| retro/models/ferrari.glb | Retro | vicent091036 (sketchfab.com/models/57bf6cc56931426e87494f554df1dab6), via the three.js examples | CC BY 4.0 |
| retro/models/milk-truck.glb (CesiumMilkTruck) | Retro | Cesium (cesium.com), from the Khronos glTF Sample Assets | CC BY 4.0 |
| angkor/models/ elephant, man | Angkor | mint.gg | CC0 |
| angkor/models/deva-lo.glb (Colossal Head of a Deva, 2011.147) | Angkor | 3D scan, The Cleveland Museum of Art (Open Access) | CC0 |
| angkor/textures/face-*.webp, face-height.png (the Bayon faces, baked from the same head, 2011.147, with a smile added) | Angkor | 3D scan, The Cleveland Museum of Art (Open Access) | CC0 |
| angkor/models/naga-buddha.glb (Naga-Enthroned Buddha, 1963.263) | Angkor | 3D scan, The Cleveland Museum of Art (Open Access) | CC0 |
| angkor/models/naga.glb (Naga finial, 1987.14.1) | Angkor | 3D scan, The Cleveland Museum of Art (Open Access) | CC0 |
| angkor/textures/ stone, stone-normal, ground, litter | Angkor | Poly Haven (large_sandstone_blocks_01, forrest_ground_01, leaves_forest_ground) | CC0 |
| cyberpunk/models/ (all, and people/) | Cyberpunk | mint.gg | CC0 |
| japan/models/ (cars, people, buildings, lantern, bamboo) | Japan | mint.gg | CC0 |
| japan/textures/ surf-a, surf-b, grass, earth | Japan | Poly Haven (japanese_cedar_planks, grey_plaster_02, grey_roof_tiles, japanese_stone_wall, lichen_rock, gravel_ground_01, aerial_grass_rock, forest_ground_04) | CC0 |

All of these were made smaller for the web (Draco, WebP). The signs in cyberpunk/textures/signs.webp are our own.
The temples, trees, palms, lotus and boats of Angkor are built in code: angkor/khmer.js and angkor/plants.js.

## Map data in Interstellar

- Satellite picture of Cambodia: Sentinel-2 cloudless 2016 by EOX IT Services GmbH (s2maps.eu), contains modified Copernicus Sentinel data, CC BY 4.0
- Vegetation, surface heat and infrared maps of Cambodia (interstellar/textures/cambodia-sensed.webp): NASA EOSDIS GIBS, MODIS on Terra, January-February 2025, several days merged to remove clouds and recoloured
- Border, rivers and lakes (interstellar/cambodia.json): Natural Earth, public domain

Draco decoder in /public/vendor/draco is copied from three/examples/jsm/libs/draco/gltf (Apache-2.0).
