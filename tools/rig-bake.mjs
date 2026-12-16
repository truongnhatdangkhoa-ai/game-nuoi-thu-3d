// headless-gl has no WebGL2, so a skinned mesh is posed on the CPU for offline pictures.
export function bake(THREE, rig) {
  const sm = rig.mesh; sm.updateMatrixWorld(true); sm.skeleton.update();
  if (!rig.baked) { const bg = sm.geometry.clone(); const sp = sm.geometry.attributes.position; bg.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(sp.count * 3), 3)); rig.baked = new THREE.Mesh(bg, sm.material); rig.baked.position.copy(sm.position); rig.baked.quaternion.copy(sm.quaternion); rig.baked.scale.copy(sm.scale); sm.parent.add(rig.baked); sm.material = new THREE.MeshBasicMaterial({ visible: false }); }
  const src = sm.geometry.attributes.position, dst = rig.baked.geometry.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < src.count; i++) { v.fromBufferAttribute(src, i); sm.applyBoneTransform(i, v); dst.setXYZ(i, v.x, v.y, v.z); }
  dst.needsUpdate = true;
}
