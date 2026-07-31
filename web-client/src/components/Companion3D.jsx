import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';

export default function Companion3D({ companionType, companionState }) {
  const containerRef = useRef(null);
  const mouseRef = useRef({ x: 0, y: 0, targetX: 0, targetY: 0 });

  useEffect(() => {
    if (!containerRef.current) return;

    // --- Scene Setup ---
    const width = containerRef.current.clientWidth;
    const height = containerRef.current.clientHeight;

    const scene = new THREE.Scene();
    
    // Add subtle ambient fog
    scene.fog = new THREE.FogExp2(0x030712, 0.08);

    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 100);
    camera.position.z = 8;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    containerRef.current.innerHTML = '';
    containerRef.current.appendChild(renderer.domElement);

    // --- Lighting ---
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.2);
    scene.add(ambientLight);

    const pointLight = new THREE.PointLight(0x00f0ff, 2, 50);
    pointLight.position.set(0, 0, 5);
    scene.add(pointLight);

    // Dynamic directional light for specular reflections
    const dirLight = new THREE.DirectionalLight(0xffffff, 1.5);
    dirLight.position.set(5, 5, 5);
    scene.add(dirLight);

    // --- Parent Companion Group (for mouse tracking and bobbing) ---
    const companionGroup = new THREE.Group();
    scene.add(companionGroup);

    // --- Ambient Particle System ---
    const particleCount = 120;
    const particleGeometry = new THREE.BufferGeometry();
    const particlePositions = new Float32Array(particleCount * 3);
    const particleSpeeds = [];

    for (let i = 0; i < particleCount; i++) {
      // Spawn in a sphere around the companion
      const r = 2.5 + Math.random() * 4;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos((Math.random() * 2) - 1);

      particlePositions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      particlePositions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
      particlePositions[i * 3 + 2] = r * Math.cos(phi);

      particleSpeeds.push({
        x: (Math.random() - 0.5) * 0.01,
        y: (Math.random() - 0.5) * 0.01,
        z: (Math.random() - 0.5) * 0.01,
        speedMultiplier: 1
      });
    }

    particleGeometry.setAttribute('position', new THREE.BufferAttribute(particlePositions, 3));

    // Particle Texture creation programmatically (glowing circle)
    const canvas = document.createElement('canvas');
    canvas.width = 16;
    canvas.height = 16;
    const ctx = canvas.getContext('2d');
    const grad = ctx.createRadialGradient(8, 8, 0, 8, 8, 8);
    grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
    grad.addColorStop(0.3, 'rgba(255, 255, 255, 0.8)');
    grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 16, 16);
    const particleTexture = new THREE.CanvasTexture(canvas);

    const particleMaterial = new THREE.PointsMaterial({
      size: 0.15,
      map: particleTexture,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      color: 0x00f0ff
    });

    const particles = new THREE.Points(particleGeometry, particleMaterial);
    scene.add(particles);

    // --- Build Companion Models ---

    // 1. Riven Core & Shards
    const rivenGroup = new THREE.Group();
    
    // Core
    const rivenCoreGeo = new THREE.IcosahedronGeometry(0.5, 2);
    const rivenCoreMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.95
    });
    const rivenCore = new THREE.Mesh(rivenCoreGeo, rivenCoreMat);
    rivenGroup.add(rivenCore);

    // Core glow shell
    const rivenGlowGeo = new THREE.SphereGeometry(0.7, 16, 16);
    const rivenGlowMat = new THREE.MeshBasicMaterial({
      color: 0x00f0ff,
      transparent: true,
      opacity: 0.25,
      blending: THREE.AdditiveBlending
    });
    const rivenGlow = new THREE.Mesh(rivenGlowGeo, rivenGlowMat);
    rivenGroup.add(rivenGlow);

    // Shards (representing fractured cube)
    // We create 8 sub-cubes/shards placed in corners
    const shards = [];
    const shardGeo = new THREE.BoxGeometry(0.45, 0.45, 0.45);
    const shardMat = new THREE.MeshPhongMaterial({
      color: 0x0c2540,
      emissive: 0x005a80,
      specular: 0x00f0ff,
      shininess: 80,
      transparent: true,
      opacity: 0.9,
      flatShading: true
    });

    const positions = [
      [-0.7, -0.7, -0.7], [0.7, -0.7, -0.7],
      [-0.7, 0.7, -0.7], [0.7, 0.7, -0.7],
      [-0.7, -0.7, 0.7], [0.7, -0.7, 0.7],
      [-0.7, 0.7, 0.7], [0.7, 0.7, 0.7]
    ];

    positions.forEach((pos, idx) => {
      const shard = new THREE.Mesh(shardGeo, shardMat.clone());
      shard.position.set(pos[0], pos[1], pos[2]);
      // Give each shard an initial orientation
      shard.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, 0);
      rivenGroup.add(shard);
      
      // Store reference with initial local positions for expansion animations
      shards.push({
        mesh: shard,
        basePos: new THREE.Vector3(pos[0], pos[1], pos[2]),
        randomSpeed: 0.5 + Math.random() * 0.5,
        rotSpeed: {
          x: (Math.random() - 0.5) * 0.02,
          y: (Math.random() - 0.5) * 0.02
        }
      });
    });

    // 2. Vesper Concentric Rings & Hex Spheres
    const vesperGroup = new THREE.Group();

    // Inner Core (Bright Orange/Yellow)
    const vesperCoreGeo = new THREE.IcosahedronGeometry(0.4, 2);
    const vesperCoreMat = new THREE.MeshBasicMaterial({
      color: 0xffaa00,
      transparent: true,
      opacity: 0.95
    });
    const vesperCore = new THREE.Mesh(vesperCoreGeo, vesperCoreMat);
    vesperGroup.add(vesperCore);

    const vesperGlowGeo = new THREE.SphereGeometry(0.6, 16, 16);
    const vesperGlowMat = new THREE.MeshBasicMaterial({
      color: 0xff5500,
      transparent: true,
      opacity: 0.3,
      blending: THREE.AdditiveBlending
    });
    const vesperGlow = new THREE.Mesh(vesperGlowGeo, vesperGlowMat);
    vesperGroup.add(vesperGlow);

    // Middle Hex-Grid/Shell (rendered as an Octahedron wireframe or custom geometry)
    const shellGeo = new THREE.OctahedronGeometry(1.0, 1);
    const shellMat = new THREE.MeshPhongMaterial({
      color: 0x2d1700,
      emissive: 0x883300,
      specular: 0xffaa00,
      shininess: 100,
      wireframe: true,
      wireframeLinewidth: 2,
      transparent: true,
      opacity: 0.8
    });
    const vesperMiddleShell = new THREE.Mesh(shellGeo, shellMat);
    vesperGroup.add(vesperMiddleShell);

    // Outer orbiting rings/plates (let's do 3 flat rings crossing each other)
    const ringGeo = new THREE.RingGeometry(1.2, 1.25, 32);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xff8c00,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.7
    });

    const ring1 = new THREE.Mesh(ringGeo, ringMat);
    const ring2 = new THREE.Mesh(ringGeo, ringMat);
    ring2.rotation.x = Math.PI / 2;
    const ring3 = new THREE.Mesh(ringGeo, ringMat);
    ring3.rotation.y = Math.PI / 2;

    const ringGroup = new THREE.Group();
    ringGroup.add(ring1);
    ringGroup.add(ring2);
    ringGroup.add(ring3);
    vesperGroup.add(ringGroup);

    // Add selected companion to the active parent group
    if (companionType === 'riven') {
      companionGroup.add(rivenGroup);
      particleMaterial.color.setHex(0x00f0ff);
      pointLight.color.setHex(0x00f0ff);
    } else {
      companionGroup.add(vesperGroup);
      particleMaterial.color.setHex(0xff7700);
      pointLight.color.setHex(0xff7700);
    }

    // --- Animation State Configuration ---
    let clock = new THREE.Clock();

    // --- Event Listeners ---
    const handleMouseMove = (e) => {
      // Calculate normalized coordinates (-1 to 1)
      mouseRef.current.targetX = (e.clientX / window.innerWidth) * 2 - 1;
      mouseRef.current.targetY = -(e.clientY / window.innerHeight) * 2 + 1;
    };

    window.addEventListener('mousemove', handleMouseMove);

    const handleResize = () => {
      if (!containerRef.current) return;
      const w = containerRef.current.clientWidth;
      const h = containerRef.current.clientHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };

    window.addEventListener('resize', handleResize);

    // --- Main Render Loop ---
    let animationFrameId;

    const animate = () => {
      animationFrameId = requestAnimationFrame(animate);

      const elapsedTime = clock.getElapsedTime();

      // 1. Mouse Interaction Smooth Lerp (as requested!)
      // Limit range of movement to avoid extreme rotation
      const limitX = mouseRef.current.targetX * 0.5;
      const limitY = mouseRef.current.targetY * 0.4;
      
      companionGroup.rotation.y += (limitX - companionGroup.rotation.y) * 0.05;
      companionGroup.rotation.x += (limitY - companionGroup.rotation.x) * 0.05;

      // Gentle floating / bobbing up and down (idle animation)
      let bobFactor = 1.0;
      let rotSpeedFactor = 1.0;
      let expandFactor = 1.0;
      let glitchFactor = 0;

      if (companionState === 'thinking') {
        bobFactor = 2.0;
        rotSpeedFactor = 3.0;
        expandFactor = 1.25;
      } else if (companionState === 'speaking') {
        bobFactor = 1.5;
        rotSpeedFactor = 1.8;
        // Erratically scale slightly or fluctuate to represent speech output
        expandFactor = 1.1 + Math.sin(elapsedTime * 20) * 0.12;
        glitchFactor = Math.random() > 0.85 ? 1 : 0;
      }

      companionGroup.position.y = Math.sin(elapsedTime * 1.5) * 0.18 * bobFactor;

      // 2. Animate specific companion mesh
      if (companionType === 'riven') {
        // Rotate Riven group slowly
        rivenGroup.rotation.y += 0.005 * rotSpeedFactor;
        
        // Pulse core glow
        const pulse = 0.25 + Math.sin(elapsedTime * (companionState === 'speaking' ? 12 : 3)) * 0.08;
        rivenGlow.scale.setScalar(1 + pulse);
        
        // Animate shards
        shards.forEach((shard) => {
          // Calculate target offset position based on state
          const targetDist = expandFactor + (glitchFactor * (Math.random() - 0.5) * 0.2);
          const targetPos = shard.basePos.clone().multiplyScalar(targetDist);
          
          // Lerp to target position
          shard.mesh.position.lerp(targetPos, 0.1);
          
          // Rotate shards
          shard.mesh.rotation.x += shard.rotSpeed.x * rotSpeedFactor;
          shard.mesh.rotation.y += shard.rotSpeed.y * rotSpeedFactor;

          // Glitch scale
          if (glitchFactor && Math.random() > 0.5) {
            shard.mesh.scale.setScalar(0.7 + Math.random() * 0.6);
          } else {
            shard.mesh.scale.lerp(new THREE.Vector3(1, 1, 1), 0.1);
          }
        });

      } else {
        // Vesper
        vesperGroup.rotation.y += 0.003 * rotSpeedFactor;
        
        // Rotate inner rings
        ringGroup.rotation.x += 0.01 * rotSpeedFactor;
        ringGroup.rotation.y += 0.008 * rotSpeedFactor;
        ringGroup.rotation.z -= 0.005 * rotSpeedFactor;

        // Middle shell rotates in opposite direction
        vesperMiddleShell.rotation.y -= 0.006 * rotSpeedFactor;
        vesperMiddleShell.rotation.x += 0.003 * rotSpeedFactor;

        // Scale pulses
        const pulse = 1.0 + Math.sin(elapsedTime * (companionState === 'speaking' ? 15 : 2.5)) * 0.07 * (companionState === 'speaking' ? 2 : 1);
        vesperMiddleShell.scale.setScalar(pulse * expandFactor);
        vesperGlow.scale.setScalar(pulse);

        // Simulated glitch/speaking rotation jumps for Vesper
        if (companionState === 'speaking' && Math.random() > 0.93) {
          ringGroup.rotation.x += (Math.random() - 0.5) * 0.3;
        }
      }

      // 3. Animate particles
      const positionsAttr = particleGeometry.attributes.position;
      const speedMult = companionState === 'thinking' ? 2.5 : (companionState === 'speaking' ? 1.8 : 1.0);
      
      for (let i = 0; i < particleCount; i++) {
        // Read coordinates
        let px = positionsAttr.getX(i);
        let py = positionsAttr.getY(i);
        let pz = positionsAttr.getZ(i);

        // Drift
        const speed = particleSpeeds[i];
        px += speed.x * speedMult;
        py += speed.y * speedMult;
        pz += speed.z * speedMult;

        // Attract lightly to mouse pointer in 3D space
        const targetWorldX = mouseRef.current.targetX * 2.0;
        const targetWorldY = mouseRef.current.targetY * 2.0;

        px += (targetWorldX - px) * 0.002 * speedMult;
        py += (targetWorldY - py) * 0.002 * speedMult;

        // Reset particle if too far
        const dist = Math.sqrt(px * px + py * py + pz * pz);
        if (dist > 7.0 || dist < 1.0) {
          const r = 2.0 + Math.random() * 3.5;
          const theta = Math.random() * Math.PI * 2;
          const phi = Math.acos((Math.random() * 2) - 1);
          px = r * Math.sin(phi) * Math.cos(theta);
          py = r * Math.sin(phi) * Math.sin(theta);
          pz = r * Math.cos(phi);
        }

        positionsAttr.setXYZ(i, px, py, pz);
      }
      positionsAttr.needsUpdate = true;

      renderer.render(scene, camera);
    };

    animate();

    // --- Cleanup ---
    return () => {
      cancelAnimationFrame(animationFrameId);
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('resize', handleResize);
      if (containerRef.current) {
        containerRef.current.innerHTML = '';
      }
      // Dispose materials/geometries
      rivenCoreGeo.dispose();
      rivenCoreMat.dispose();
      rivenGlowGeo.dispose();
      rivenGlowMat.dispose();
      shardGeo.dispose();
      shardMat.dispose();
      vesperCoreGeo.dispose();
      vesperCoreMat.dispose();
      vesperGlowGeo.dispose();
      vesperGlowMat.dispose();
      shellGeo.dispose();
      shellMat.dispose();
      ringGeo.dispose();
      ringMat.dispose();
      particleGeometry.dispose();
      particleMaterial.dispose();
      particleTexture.dispose();
    };
  }, [companionType, companionState]);

  return <div ref={containerRef} className="canvas-container" />;
}
