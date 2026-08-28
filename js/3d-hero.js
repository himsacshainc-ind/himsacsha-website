// ============================================
// 3D HERO ANIMATION - Three.js
// ============================================

(function() {
  const canvas = document.getElementById('hero-canvas');
  if (!canvas || typeof THREE === 'undefined') return;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(75, canvas.clientWidth / canvas.clientHeight, 0.1, 1000);
  const renderer = new THREE.WebGLRenderer({ canvas: canvas, alpha: true, antialias: true });
  renderer.setSize(canvas.clientWidth, canvas.clientHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

  // Create floating solar panels
  const panels = [];
  const panelGeometry = new THREE.BoxGeometry(2, 0.1, 1.5);
  const panelMaterial = new THREE.MeshBasicMaterial({ color: 0x12564F, transparent: true, opacity: 0.6 });
  
  for (let i = 0; i < 8; i++) {
    const panel = new THREE.Mesh(panelGeometry, panelMaterial.clone());
    panel.position.set(
      (Math.random() - 0.5) * 20,
      (Math.random() - 0.5) * 10,
      (Math.random() - 0.5) * 10 - 5
    );
    panel.rotation.x = Math.random() * Math.PI;
    panel.rotation.y = Math.random() * Math.PI;
    panel.userData = {
      rotSpeed: 0.001 + Math.random() * 0.002,
      floatSpeed: 0.5 + Math.random() * 0.5,
      floatOffset: Math.random() * Math.PI * 2
    };
    panels.push(panel);
    scene.add(panel);
  }

  // Create floating wind turbine blades (lines)
  const blades = [];
  for (let i = 0; i < 3; i++) {
    const points = [];
    for (let j = 0; j < 3; j++) {
      points.push(new THREE.Vector3(
        Math.cos(j * 2.094) * (2 + i * 0.5),
        Math.sin(j * 2.094) * (2 + i * 0.5),
        i * 0.5
      ));
    }
    points.push(points[0].clone());
    const geometry = new THREE.BufferGeometry().setFromPoints(points);
    const material = new THREE.LineBasicMaterial({ color: 0xC9A227, transparent: true, opacity: 0.4 });
    const blade = new THREE.Line(geometry, material);
    blade.position.set(
      (Math.random() - 0.5) * 15,
      (Math.random() - 0.5) * 8,
      -3 - Math.random() * 3
    );
    blade.userData = { rotSpeed: 0.01 + Math.random() * 0.02 };
    blades.push(blade);
    scene.add(blade);
  }

  // Create particles (energy dots)
  const particleCount = 100;
  const particleGeometry = new THREE.BufferGeometry();
  const positions = new Float32Array(particleCount * 3);
  for (let i = 0; i < particleCount * 3; i += 3) {
    positions[i] = (Math.random() - 0.5) * 30;
    positions[i + 1] = (Math.random() - 0.5) * 15;
    positions[i + 2] = (Math.random() - 0.5) * 15 - 5;
  }
  particleGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const particleMaterial = new THREE.PointsMaterial({ color: 0xC9A227, size: 0.08, transparent: true, opacity: 0.6 });
  const particles = new THREE.Points(particleGeometry, particleMaterial);
  scene.add(particles);

  camera.position.z = 10;

  let mouseX = 0, mouseY = 0;
  document.addEventListener('mousemove', (e) => {
    mouseX = (e.clientX / window.innerWidth - 0.5) * 2;
    mouseY = (e.clientY / window.innerHeight - 0.5) * 2;
  });

  function animate() {
    requestAnimationFrame(animate);
    const time = Date.now() * 0.001;

    // Animate solar panels
    panels.forEach(panel => {
      panel.rotation.x += panel.userData.rotSpeed;
      panel.rotation.y += panel.userData.rotSpeed * 0.7;
      panel.position.y += Math.sin(time * panel.userData.floatSpeed + panel.userData.floatOffset) * 0.005;
    });

    // Animate wind blades
    blades.forEach(blade => {
      blade.rotation.z += blade.userData.rotSpeed;
    });

    // Animate particles
    particles.rotation.y += 0.0005;

    // Camera follows mouse
    camera.position.x += (mouseX * 2 - camera.position.x) * 0.02;
    camera.position.y += (-mouseY * 2 - camera.position.y) * 0.02;
    camera.lookAt(scene.position);

    renderer.render(scene, camera);
  }
  animate();

  // Handle resize
  window.addEventListener('resize', () => {
    camera.aspect = canvas.clientWidth / canvas.clientHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(canvas.clientWidth, canvas.clientHeight);
  });
})();

// ============================================
// WIND TURBINE 3D - Canvas 2D
// ============================================
(function() {
  const canvas = document.getElementById('wind3d');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  let angle = 0;

  function drawTurbine() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const cx = canvas.width / 2;
    const cy = canvas.height / 2 + 40;

    // Tower
    ctx.fillStyle = '#0F2A3D';
    ctx.beginPath();
    ctx.moveTo(cx - 8, cy);
    ctx.lineTo(cx - 4, cy - 80);
    ctx.lineTo(cx + 4, cy - 80);
    ctx.lineTo(cx + 8, cy);
    ctx.closePath();
    ctx.fill();

    // Hub
    ctx.fillStyle = '#C9A227';
    ctx.beginPath();
    ctx.arc(cx, cy - 85, 10, 0, Math.PI * 2);
    ctx.fill();

    // Blades
    for (let i = 0; i < 3; i++) {
      ctx.save();
      ctx.translate(cx, cy - 85);
      ctx.rotate(angle + (i * Math.PI * 2 / 3));
      ctx.fillStyle = '#1D7A6E';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(15, -30, 5, -60);
      ctx.quadraticCurveTo(-5, -60, 0, 0);
      ctx.fill();
      ctx.restore();
    }

    angle += 0.03;
    requestAnimationFrame(drawTurbine);
  }
  drawTurbine();
})();
