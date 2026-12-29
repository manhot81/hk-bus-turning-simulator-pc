/**
 * Lightweight Open3Dhk 3D World Loader for v2.2 Stable Roads (v2.4)
 *
 * Streams & caches LandsD Open3Dhk TERRAIN(TB) (fixed-UV true-ortho ground & 3D mountains),
 * INFRASTRUCTURE (3D MTR viaducts, stations, pedestrian footbridges & bridges), and
 * F2 L18/L17 pure photorealistic Sha Tin buildings calibrated directly into v2.2's
 * exact (<0.07m) coordinate frame.
 */
(function () {
  'use strict';

  const cache = {
    loading: false,
    loaded: false,
    worldGroup: null,
    statusText: '',
    listeners: []
  };

  function emitStatus(txt) {
    cache.statusText = txt;
    for (let i = 0; i < cache.listeners.length; i++) {
      try { cache.listeners[i](txt); } catch (_e) {}
    }
  }

  function hasBundledWorld() {
    const m = window.OPEN3DHK_V22_WORLD;
    if (!m) return false;
    const total = (m.terrainChunks || []).length + (m.infraChunks || []).length + (m.buildingChunks || []).length;
    return total > 0;
  }

  async function readBinaryAsset(relPath) {
    if (window.busSimDesktop && typeof window.busSimDesktop.readAsset === 'function') {
      const raw = await window.busSimDesktop.readAsset(relPath);
      if (raw instanceof ArrayBuffer) return raw;
      if (raw && raw.buffer) return raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength);
      if (raw && raw.data) return new Uint8Array(raw.data).buffer;
    }
    const resp = await fetch('./assets/' + relPath);
    if (!resp.ok) throw new Error('HTTP ' + resp.status + ' loading ' + relPath);
    return await resp.arrayBuffer();
  }

  function optimizeChunkMaterials(root, kind, maxAniso) {
    root.traverse((obj) => {
      if (!obj.isMesh) return;
      obj.castShadow = false;
      obj.receiveShadow = false;
      obj.frustumCulled = true;
      obj.matrixAutoUpdate = false;
      obj.updateMatrix();

      const oldMats = Array.isArray(obj.material) ? obj.material : [obj.material];
      const newMats = oldMats.map((m) => {
        if (!m) return m;
        const map = m.map || null;
        if (map) {
          map.encoding = THREE.LinearEncoding;
          map.magFilter = THREE.LinearFilter;
          map.minFilter = THREE.LinearMipmapLinearFilter;
          map.anisotropy = kind === 'terrain' ? Math.min(16, maxAniso) : Math.min(8, maxAniso);
          map.needsUpdate = true;
        }
        const mat = new THREE.MeshBasicMaterial({
          map,
          color: kind === 'infra' ? 0xf8fafc : 0xffffff,
          side: kind === 'terrain' ? THREE.FrontSide : THREE.DoubleSide,
          polygonOffset: kind === 'terrain',
          polygonOffsetFactor: kind === 'terrain' ? 4 : 0,
          polygonOffsetUnits: kind === 'terrain' ? 4 : 0
        });
        if (m.dispose) m.dispose();
        return mat;
      });
      obj.material = Array.isArray(obj.material) ? newMats : newMats[0];
    });
  }

  function attach(roadGroup, renderer, onStatus) {
    if (!hasBundledWorld() || typeof THREE === 'undefined' || typeof THREE.GLTFLoader !== 'function') {
      return false;
    }
    if (onStatus) {
      cache.listeners = [onStatus];
      if (cache.statusText) onStatus(cache.statusText);
    }

    if (!cache.worldGroup) {
      cache.worldGroup = new THREE.Group();
      cache.worldGroup.name = 'Open3DhkV22World';
    }
    if (cache.worldGroup.parent !== roadGroup) {
      roadGroup.add(cache.worldGroup);
    }
    if (cache.loaded || cache.loading) {
      return true;
    }

    cache.loading = true;
    const meta = window.OPEN3DHK_V22_WORLD;
    const maxAniso = (renderer && renderer.capabilities && renderer.capabilities.getMaxAnisotropy)
      ? renderer.capabilities.getMaxAnisotropy()
      : 8;

    (async () => {
      try {
        const loader = new THREE.GLTFLoader();
        const terrainItems = (meta.terrainChunks || []).map((c) => ({ file: c.file, kind: 'terrain' }));
        const infraItems = (meta.infraChunks || []).map((c) => ({ file: c.file, kind: 'infra' }));
        const bldgItems = (meta.buildingChunks || []).map((c) => ({ file: c.file, kind: 'building' }));
        const total = terrainItems.length + infraItems.length + bldgItems.length;
        let done = 0;

        emitStatus(` · Open3Dhk 載入中 0/${total}...`);

        const runOne = async (item) => {
          try {
            const ab = await readBinaryAsset(item.file);
            await new Promise((resolve, reject) => {
              loader.parse(
                ab,
                '',
                (gltf) => {
                  if (gltf && gltf.scene) {
                    optimizeChunkMaterials(gltf.scene, item.kind, maxAniso);
                    gltf.scene.updateMatrixWorld(true);
                    cache.worldGroup.add(gltf.scene);
                  }
                  resolve();
                },
                (err) => reject(err)
              );
            });
          } catch (err) {
            console.warn('[Open3Dhk v2.2] Failed loading chunk', item.file, err);
          }
          done += 1;
          if (done < total) {
            emitStatus(` · Open3Dhk 全實景載入 ${done}/${total}...`);
          }
        };

        // Load terrain ground first, then infra + buildings in parallel batches of 3
        for (let i = 0; i < terrainItems.length; i += 3) {
          await Promise.all(terrainItems.slice(i, i + 3).map(runOne));
        }
        const others = infraItems.concat(bldgItems);
        for (let i = 0; i < others.length; i += 3) {
          await Promise.all(others.slice(i, i + 3).map(runOne));
        }

        cache.loaded = true;
        cache.loading = false;
        const st = meta.stats || {};
        emitStatus(` · Open3Dhk 全實景 ✓ (${st.terrainPatches || 0}地形/${st.infraStructures || 0}橋/${st.buildingTiles || 0}實景大廈)`);
      } catch (err) {
        console.error('[Open3Dhk v2.2] Load error:', err);
        cache.loading = false;
        emitStatus(' · Open3Dhk 載入失敗');
      }
    })();

    return true;
  }

  window.Open3DhkV22Loader = {
    hasBundledWorld,
    attach,
    getStatusText: () => cache.statusText
  };
})();
