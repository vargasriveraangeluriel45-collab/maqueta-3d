/* ==========================================================================
   PORTAFOLIO ARQUITECTÓNICO — LÓGICA INTERACTIVA
   Librerías: Lenis · GSAP 3 + ScrollTrigger · @google/model-viewer (v3.5.0)
   ========================================================================== */

(() => {
  'use strict';

  /* ------------------------------------------------------------------------
     1. INICIALIZACIÓN DE LENIS SMOOTH SCROLL Y GSAP SCROLLTRIGGER
     ------------------------------------------------------------------------ */
  let lenis = null;

  function initSmoothScroll() {
    if (typeof Lenis === 'undefined') return;

    lenis = new Lenis({
      duration: 1.15,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
      wheelMultiplier: 0.95,
      touchMultiplier: 1.5
    });

    if (typeof gsap !== 'undefined' && typeof ScrollTrigger !== 'undefined') {
      gsap.registerPlugin(ScrollTrigger);
      lenis.on('scroll', ScrollTrigger.update);
      gsap.ticker.add((time) => {
        lenis.raf(time * 1000);
      });
      gsap.ticker.lagSmoothing(0);
    } else {
      const raf = (time) => {
        lenis.raf(time);
        requestAnimationFrame(raf);
      };
      requestAnimationFrame(raf);
    }
  }

  function initScrollAnimations() {
    if (typeof gsap === 'undefined' || typeof ScrollTrigger === 'undefined') return;

    // Hero zoom-out sutil controlado por scroll
    const heroImg = document.querySelector('.hero-img');
    const heroSection = document.querySelector('.hero');
    if (heroImg && heroSection) {
      gsap.fromTo(
        heroImg,
        { scale: 1.12 },
        {
          scale: 1.0,
          ease: 'none',
          scrollTrigger: {
            trigger: heroSection,
            start: 'top top',
            end: 'bottom top',
            scrub: true
          }
        }
      );
    }

    // Revelados sutiles de bloques al hacer scroll (sin rebotes)
    document.querySelectorAll('.reveal-up').forEach((el) => {
      gsap.fromTo(
        el,
        { y: 24, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.75,
          ease: 'power3.out',
          clearProps: 'transform',
          scrollTrigger: {
            trigger: el,
            start: 'top 88%',
            once: true
          }
        }
      );
    });
  }

  /* ------------------------------------------------------------------------
     2. FALLBACK EDITORIAL PARA IMÁGENES DE CARPETA assets/
     Si alguna fotografía o plano aún no existe en assets/, muestra una retícula
     técnica con el nombre de archivo esperado sin mostrar iconos rotos.
     ------------------------------------------------------------------------ */
  function attachPlaceholder(img) {
    const frame = img.closest('.media-frame');
    if (!frame) return;

    const showFallback = () => {
      frame.classList.add('is-placeholder');
      let overlay = frame.querySelector('.placeholder-overlay');
      if (!overlay) {
        overlay = document.createElement('div');
        overlay.className = 'placeholder-overlay';

        const code = document.createElement('span');
        code.className = 'placeholder-code';

        const hint = document.createElement('span');
        hint.className = 'placeholder-hint';

        overlay.appendChild(code);
        overlay.appendChild(hint);
        frame.appendChild(overlay);
      }

      overlay.querySelector('.placeholder-code').textContent =
        img.dataset.placeholderLabel || img.getAttribute('src');
      overlay.querySelector('.placeholder-hint').textContent =
        img.dataset.placeholderHint || 'Coloca tu archivo en la ruta indicada para visualizarlo aquí.';
    };

    const hideFallback = () => {
      frame.classList.remove('is-placeholder');
      const existing = frame.querySelector('.placeholder-overlay');
      if (existing) existing.remove();
    };

    img.addEventListener('error', showFallback);
    img.addEventListener('load', () => {
      if (img.naturalWidth > 0) {
        hideFallback();
      } else {
        showFallback();
      }
    });

    if (img.complete && img.naturalWidth === 0) {
      showFallback();
    }
  }

  function initImageFallbacks() {
    document.querySelectorAll('img[data-placeholder-label]').forEach(attachPlaceholder);
  }

  function createBlueprintSvgDataUri(title, filePath) {
    const safeTitle = (title || 'LÁMINA ARQUITECTÓNICA').replace(/[<>&"]/g, '');
    const safeFile = (filePath || 'assets/').replace(/[<>&"]/g, '');
    const svg = `
      <svg xmlns="http://www.w3.org/2000/svg" width="1600" height="900" viewBox="0 0 1600 900">
        <defs>
          <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
            <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#262626" stroke-width="1"/>
          </pattern>
        </defs>
        <rect width="1600" height="900" fill="#121212"/>
        <rect width="1600" height="900" fill="url(#grid)"/>
        <rect x="60" y="60" width="1480" height="780" fill="none" stroke="#3A3936" stroke-width="1.5"/>
        <line x1="800" y1="60" x2="800" y2="840" stroke="#262626" stroke-dasharray="8 8"/>
        <line x1="60" y1="450" x2="1540" y2="450" stroke="#262626" stroke-dasharray="8 8"/>
        <text x="800" y="425" fill="#F4F3EF" font-family="monospace" font-size="26" text-anchor="middle" letter-spacing="4">${safeTitle}</text>
        <text x="800" y="470" fill="#9A9893" font-family="monospace" font-size="18" text-anchor="middle" letter-spacing="2">REEMPLAZAR RECURSO EN: ${safeFile}</text>
      </svg>`;
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  }

  /* ------------------------------------------------------------------------
     3. NAVEGACIÓN ENTRE VISTAS (01. PROYECTO FINAL <-> 02. BITÁCORA)
     ------------------------------------------------------------------------ */
  let activeViewId = 'view-final';
  let isTransitioningView = false;

  function switchView(targetViewId, updateHash = true) {
    if (isTransitioningView || targetViewId === activeViewId) return;
    const currentView = document.getElementById(activeViewId);
    const nextView = document.getElementById(targetViewId);
    if (!currentView || !nextView) return;

    isTransitioningView = true;

    // Actualizar botones de barra superior
    document.querySelectorAll('.view-tab[data-view-target]').forEach((btn) => {
      const isMatch = btn.dataset.viewTarget === targetViewId;
      btn.classList.toggle('is-active', isMatch);
      btn.setAttribute('aria-selected', String(isMatch));
    });

    if (updateHash) {
      const hashName = targetViewId === 'view-proceso' ? '#bitacora' : '#proyecto-final';
      history.replaceState(null, '', hashName);
    }

    const revealNext = () => {
      currentView.classList.remove('is-active');
      currentView.setAttribute('aria-hidden', 'true');

      if (lenis) {
        lenis.scrollTo(0, { immediate: true });
      } else {
        window.scrollTo(0, 0);
      }

      nextView.classList.add('is-active');
      nextView.setAttribute('aria-hidden', 'false');
      activeViewId = targetViewId;

      if (typeof gsap !== 'undefined') {
        gsap.fromTo(
          nextView,
          { opacity: 0, y: 16 },
          {
            opacity: 1,
            y: 0,
            duration: 0.45,
            ease: 'power3.out',
            clearProps: 'transform',
            onComplete: () => {
              isTransitioningView = false;
              if (typeof ScrollTrigger !== 'undefined') {
                ScrollTrigger.refresh();
              }
            }
          }
        );
      } else {
        nextView.style.opacity = '1';
        isTransitioningView = false;
      }
    };

    if (typeof gsap !== 'undefined') {
      gsap.to(currentView, {
        opacity: 0,
        y: -10,
        duration: 0.24,
        ease: 'power2.in',
        onComplete: revealNext
      });
    } else {
      revealNext();
    }
  }

  function initViewNavigation() {
    document.querySelectorAll('[data-view-target]').forEach((trigger) => {
      trigger.addEventListener('click', () => {
        switchView(trigger.dataset.viewTarget);
      });
    });

    // Soporte de hash inicial (#bitacora)
    if (window.location.hash === '#bitacora') {
      const viewFinal = document.getElementById('view-final');
      const viewProceso = document.getElementById('view-proceso');
      if (viewFinal && viewProceso) {
        viewFinal.classList.remove('is-active');
        viewFinal.setAttribute('aria-hidden', 'true');
        viewProceso.classList.add('is-active');
        viewProceso.setAttribute('aria-hidden', 'false');
        viewProceso.style.opacity = '1';
        activeViewId = 'view-proceso';

        document.querySelectorAll('.view-tab[data-view-target]').forEach((btn) => {
          const isMatch = btn.dataset.viewTarget === 'view-proceso';
          btn.classList.toggle('is-active', isMatch);
          btn.setAttribute('aria-selected', String(isMatch));
        });
      }
    }
  }

  /* ------------------------------------------------------------------------
     4. EXPLORADOR ESPACIAL 3D INTERACTIVO (<model-viewer>)
     ------------------------------------------------------------------------ */
  function initModelViewer() {
    const visor = document.getElementById('visor');
    if (!visor) return;

    const progressOverlay = document.getElementById('mv-progress');
    const progressBar = document.getElementById('mv-progress-bar');
    const progressText = document.getElementById('mv-progress-text');
    const telemetryBadge = document.getElementById('mv-telemetry');
    const resetBtn = document.getElementById('btn-reset-3d');
    const tourItems = document.querySelectorAll('.tour-item');

    let modelLoaded = false;

    // Barra de progreso de carga del archivo maqueta.glb
    visor.addEventListener('progress', (event) => {
      const progress = Math.round((event.detail.totalProgress || 0) * 100);
      if (progressBar) progressBar.style.width = `${progress}%`;
      if (progressText) progressText.textContent = `CARGANDO MAQUETA 3D · ${progress}%`;
    });

    // Inyección de luz direccional de estudio (85° elevación, 360° azimut, 2048x2048)
    visor.addEventListener('load', () => {
      modelLoaded = true;
      if (progressOverlay) progressOverlay.classList.add('is-hidden');

      const simboloEscena = Object.getOwnPropertySymbols(visor).find(
        (s) => s.description === 'scene'
      );
      const escena = simboloEscena ? visor[simboloEscena] : null;
      if (!escena) return;

      const dims = visor.getDimensions();
      const maxDim = Math.max(dims.x, dims.y, dims.z) || 10;
      const distanciaSol = maxDim * 2;
      const alcance = maxDim * 1.2;

      escena.traverse((obj) => {
        if (obj.isMesh) {
          obj.castShadow = true;
          obj.receiveShadow = true;
        }
      });

      const LuzDireccional = escena.shadowLight ? escena.shadowLight.constructor : null;
      if (LuzDireccional) {
        const solPropio = new LuzDireccional(0xffffff, 2.8);
        solPropio.castShadow = true;
        solPropio.shadow.mapSize.set(2048, 2048);
        solPropio.shadow.bias = -0.0005;
        solPropio.shadow.normalBias = maxDim * 0.003;
        solPropio.shadow.camera.left = -alcance;
        solPropio.shadow.camera.right = alcance;
        solPropio.shadow.camera.top = alcance;
        solPropio.shadow.camera.bottom = -alcance;
        solPropio.shadow.camera.near = 0.01;
        solPropio.shadow.camera.far = distanciaSol * 3;
        solPropio.shadow.camera.updateProjectionMatrix();

        const azimut = (360 * Math.PI) / 180;
        const elevacion = (85 * Math.PI) / 180;
        const rHorizontal = Math.cos(elevacion) * distanciaSol;

        solPropio.position.set(
          Math.cos(azimut) * rHorizontal,
          Math.sin(elevacion) * distanciaSol,
          Math.sin(azimut) * rHorizontal
        );
        solPropio.target.position.set(0, 0, 0);
        solPropio.target.updateMatrixWorld();

        escena.add(solPropio);
        escena.add(solPropio.target);
      }
    });

    // Doble clic / doble toque para centrar cameraTarget en cualquier punto o silla
    function enfocarPunto(clientX, clientY) {
      if (typeof visor.positionAndNormalFromPoint !== 'function') return;
      const impacto = visor.positionAndNormalFromPoint(clientX, clientY);
      if (!impacto) return;

      const { x, y, z } = impacto.position;
      visor.cameraTarget = `${x}m ${y}m ${z}m`;

      const orbitaActual = visor.getCameraOrbit();
      const dims = visor.getDimensions();
      const maxDim = Math.max(dims.x, dims.y, dims.z) || 10;
      const distanciaDetalle = maxDim * 0.14;

      visor.cameraOrbit = `${orbitaActual.theta}rad ${orbitaActual.phi}rad ${distanciaDetalle}m`;
      visor.fieldOfView = '22deg';

      if (telemetryBadge) {
        telemetryBadge.textContent = `ENFOQUE DIRECTO · ${x.toFixed(2)}, ${y.toFixed(2)}, ${z.toFixed(2)}`;
      }
    }

    visor.addEventListener('dblclick', (e) => enfocarPunto(e.clientX, e.clientY));

    let ultimoToque = 0;
    visor.addEventListener('touchend', (e) => {
      if (e.touches.length > 0) return;
      const ahora = Date.now();
      if (ahora - ultimoToque < 300 && e.changedTouches.length === 1) {
        const toque = e.changedTouches[0];
        enfocarPunto(toque.clientX, toque.clientY);
      }
      ultimoToque = ahora;
    });

    // Telemetría de órbita en tiempo real
    visor.addEventListener('camera-change', (e) => {
      if (!telemetryBadge || !modelLoaded) return;
      if (e.detail && e.detail.source === 'user-interaction') {
        const orbit = visor.getCameraOrbit();
        const thetaDeg = Math.round(((orbit.theta * 180) / Math.PI) % 360);
        const phiDeg = Math.round((orbit.phi * 180) / Math.PI);
        telemetryBadge.textContent = `ÓRBITA 360° · θ ${thetaDeg}° / φ ${phiDeg}°`;
      }
    });

    // Presets del Recorrido Guiado (4 puntos de interés)
    function applyPreset(item) {
      tourItems.forEach((el) => {
        el.classList.remove('is-active');
        const btn = el.querySelector('.tour-btn');
        if (btn) btn.setAttribute('aria-expanded', 'false');
      });

      item.classList.add('is-active');
      const activeBtn = item.querySelector('.tour-btn');
      if (activeBtn) activeBtn.setAttribute('aria-expanded', 'true');

      const preset = item.dataset.preset;
      let orbit = item.dataset.orbit || '45deg 65deg auto';
      const fov = item.dataset.fov || '30deg';
      let target = item.dataset.target || 'auto auto auto';

      // Para el punto 04 (Escala Humana y Mobiliario), calculamos acercamiento interior proporcional
      if (preset === '04' && modelLoaded && typeof visor.getDimensions === 'function') {
        const dims = visor.getDimensions();
        const center = visor.getBoundingBoxCenter();
        const maxDim = Math.max(dims.x, dims.y, dims.z) || 10;
        const interiorDist = (maxDim * 0.36).toFixed(3);
        // Enfocamos ligeramente por debajo del centro vertical para situar la mirada a escala humana
        const targetY = (center.y - dims.y * 0.12).toFixed(3);
        target = `${center.x.toFixed(3)}m ${targetY}m ${center.z.toFixed(3)}m`;
        orbit = `24deg 78deg ${interiorDist}m`;
      }

      visor.cameraTarget = target;
      visor.cameraOrbit = orbit;
      visor.fieldOfView = fov;

      if (telemetryBadge) {
        telemetryBadge.textContent = `PUNTO ${preset} · ${item.dataset.short || 'RECORRIDO'}`;
      }
    }

    tourItems.forEach((item) => {
      const btn = item.querySelector('.tour-btn');
      if (!btn) return;
      btn.addEventListener('click', () => applyPreset(item));
    });

    if (resetBtn && tourItems.length > 0) {
      resetBtn.addEventListener('click', () => applyPreset(tourItems[0]));
    }
  }

  /* ------------------------------------------------------------------------
     5. VISOR DE PLANIMETRÍA TÉCNICA CON TRANSICIÓN HORIZONTAL
     ------------------------------------------------------------------------ */
  const PLANIMETRY_DATA = {
    planta: {
      src: 'assets/PLANTAFINAL.webp',
      alt: 'Planta final del Pabellón de Estar y Contemplación con niveles NPT, cortes y las 19 piezas curadas',
      code: 'LÁMINA PL-01 · PLANTA FINAL · ESC. 1:50',
      title: '01. Planta Final',
      caption: 'Planta arquitectónica definitiva (Esc. 1:50): niveles NPT, proyecciones de cubiertas, ejes de corte A-A\' / B-B\' y emplazamiento de las 19 sillas.',
      placeholderLabel: 'assets/PLANTAFINAL.webp',
      placeholderHint: 'Planta arquitectónica ejecutiva (formato horizontal recomendado).'
    },
    cortes: {
      src: 'assets/fachadasycortestransversalesfinales.webp',
      alt: 'Fachadas Oriente y Poniente y Corte Transversal A-A\' del Pabellón de Estar y Contemplación',
      code: 'LÁMINA FC-1-2 · CORTES Y FACHADAS TRANSVERSALES · ESC. 1:50',
      title: '02. Fachadas y Cortes 1–2',
      caption: 'Fachada Oriente, Fachada Poniente y Corte Transversal A-A\' (Esc. 1:50): cotas de alturas, desniveles interiores y relación con la vegetación de CU.',
      placeholderLabel: 'assets/fachadasycortestransversalesfinales.webp',
      placeholderHint: 'Cortes longitudinales y transversales con niveles y cotas.'
    },
    alzados: {
      src: 'assets/fachadasycorteslongitudinalesfinales.webp',
      alt: 'Fachada Sur y Corte Longitudinal B-B\' del Pabellón de Estar y Contemplación',
      code: 'LÁMINA FC-2-2 · CORTES Y FACHADAS LONGITUDINALES · ESC. 1:50',
      title: '03. Fachadas y Cortes 2–2',
      caption: 'Fachada Sur y Corte Longitudinal B-B\' (Esc. 1:50): secuencia continua de muros, vanos, cambios de nivel y alturas de cubiertas.',
      placeholderLabel: 'assets/fachadasycorteslongitudinalesfinales.webp',
      placeholderHint: 'Cortes y fachadas longitudinales finales.'
    },
    perspectivas: {
      src: 'assets/apuntesperspectivosfinales.webp',
      alt: 'Apuntes perspectivos finales mostrando transiciones espaciales, cubiertas e iluminación',
      code: 'LÁMINA AP-04 · APUNTES PERSPECTIVOS',
      title: '04. Apuntes Perspectivos',
      caption: 'Cuatro vistas perspectivas comentadas: transición entre salas, cubiertas con intención lumínica, apreciación a distancia y flujos de estar.',
      placeholderLabel: 'assets/apuntesperspectivosfinales.webp',
      placeholderHint: 'Apuntes perspectivos finales del conjunto.'
    }
  };

  function initPlanimetryViewer() {
    const tabs = document.querySelectorAll('.plan-tab[data-plan]');
    const stage = document.getElementById('plan-stage');
    const stageInner = document.getElementById('plan-stage-inner');
    const img = document.getElementById('plan-img');
    const codeEl = document.getElementById('plan-code');
    const captionEl = document.getElementById('plan-caption');
    const inspectBtn = document.getElementById('btn-inspect-plan');

    if (!tabs.length || !stage || !img) return;

    let currentKey = 'planta';

    const openCurrentPlanLightbox = () => {
      const data = PLANIMETRY_DATA[currentKey];
      openLightbox({
        src: data.src,
        title: `${data.title} — ${data.code}`,
        isMissing: stage.classList.contains('is-placeholder'),
        placeholderLabel: data.placeholderLabel
      });
    };

    stage.addEventListener('click', openCurrentPlanLightbox);
    if (inspectBtn) {
      inspectBtn.addEventListener('click', openCurrentPlanLightbox);
    }

    tabs.forEach((tab) => {
      tab.addEventListener('click', () => {
        const key = tab.dataset.plan;
        if (key === currentKey || !PLANIMETRY_DATA[key]) return;
        currentKey = key;

        tabs.forEach((t) => {
          const active = t === tab;
          t.classList.toggle('is-active', active);
          t.setAttribute('aria-selected', String(active));
        });

        const data = PLANIMETRY_DATA[key];

        const swapContent = () => {
          img.dataset.placeholderLabel = data.placeholderLabel;
          img.dataset.placeholderHint = data.placeholderHint;
          img.alt = data.alt;
          img.src = data.src;
          if (codeEl) codeEl.textContent = data.code;
          if (captionEl) captionEl.textContent = data.caption;
        };

        if (typeof gsap !== 'undefined' && stageInner) {
          gsap.killTweensOf(stageInner);
          gsap.to(stageInner, {
            opacity: 0,
            x: -24,
            duration: 0.2,
            ease: 'power2.in',
            onComplete: () => {
              swapContent();
              gsap.fromTo(
                stageInner,
                { opacity: 0, x: 32, clipPath: 'inset(0 0 0 100%)' },
                {
                  opacity: 1,
                  x: 0,
                  clipPath: 'inset(0 0 0 0%)',
                  duration: 0.45,
                  ease: 'power3.out',
                  clearProps: 'clipPath,transform'
                }
              );
            }
          });
        } else {
          swapContent();
        }
      });
    });
  }

  /* ------------------------------------------------------------------------
     6. LIGHTBOX CON ZOOM FLUIDO (RUEDA + PELLIZCO TÁCTIL) Y ARRASTRE LIBRE
     ------------------------------------------------------------------------ */
  let lbOpenFn = null;

  function openLightbox(options) {
    if (typeof lbOpenFn === 'function') lbOpenFn(options);
  }

  function initLightbox() {
    const modal = document.getElementById('lightbox');
    const canvas = document.getElementById('lightbox-canvas');
    const lbImg = document.getElementById('lightbox-img');
    const lbCaption = document.getElementById('lightbox-caption');
    const zoomReadout = document.getElementById('lb-zoom-readout');
    const btnIn = document.getElementById('lb-zoom-in');
    const btnOut = document.getElementById('lb-zoom-out');
    const btnReset = document.getElementById('lb-zoom-reset');
    const btnClose = document.getElementById('lb-close');

    if (!modal || !canvas || !lbImg) return;

    let scale = 1;
    let panX = 0;
    let panY = 0;
    const MIN_SCALE = 1;
    const MAX_SCALE = 6;

    let isPanning = false;
    let startX = 0;
    let startY = 0;
    let originPanX = 0;
    let originPanY = 0;

    // Pinch-to-zoom state
    let pinchStartDist = 0;
    let pinchStartScale = 1;

    function applyTransform() {
      if (scale <= 1) {
        scale = 1;
        panX = 0;
        panY = 0;
      }
      lbImg.style.transform = `translate3d(${panX}px, ${panY}px, 0) scale(${scale})`;
      if (zoomReadout) {
        zoomReadout.textContent = `${Math.round(scale * 100)}%`;
      }
    }

    function setZoom(nextScale, focalClientX = null, focalClientY = null) {
      const clamped = Math.min(MAX_SCALE, Math.max(MIN_SCALE, nextScale));
      if (clamped === scale) return;

      if (focalClientX !== null && focalClientY !== null && clamped > 1) {
        const rect = canvas.getBoundingClientRect();
        const cx = focalClientX - (rect.left + rect.width / 2);
        const cy = focalClientY - (rect.top + rect.height / 2);
        const factor = clamped / scale;
        panX = cx - (cx - panX) * factor;
        panY = cy - (cy - panY) * factor;
      }

      scale = clamped;
      applyTransform();
    }

    function close() {
      modal.classList.remove('is-open');
      modal.setAttribute('aria-hidden', 'true');
      document.body.classList.remove('modal-open');
      if (lenis) lenis.start();
    }

    lbOpenFn = ({ src, title, isMissing, placeholderLabel }) => {
      scale = 1;
      panX = 0;
      panY = 0;
      applyTransform();

      if (lbCaption) lbCaption.textContent = title || 'INSPECCIÓN DE LÁMINA';
      lbImg.alt = title || 'Inspección en alta resolución';

      if (isMissing) {
        lbImg.src = createBlueprintSvgDataUri(title, placeholderLabel || src);
      } else {
        lbImg.onerror = () => {
          lbImg.onerror = null;
          lbImg.src = createBlueprintSvgDataUri(title, placeholderLabel || src);
        };
        lbImg.src = src;
      }

      modal.classList.add('is-open');
      modal.setAttribute('aria-hidden', 'false');
      document.body.classList.add('modal-open');
      if (lenis) lenis.stop();
    };

    // Botones de zoom y cierre
    if (btnIn) btnIn.addEventListener('click', () => setZoom(scale + 0.6));
    if (btnOut) btnOut.addEventListener('click', () => setZoom(scale - 0.6));
    if (btnReset) btnReset.addEventListener('click', () => {
      scale = 1;
      panX = 0;
      panY = 0;
      applyTransform();
    });
    if (btnClose) btnClose.addEventListener('click', close);

    // Zoom con rueda del ratón
    canvas.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        const delta = e.deltaY < 0 ? 0.28 : -0.28;
        setZoom(scale * (1 + delta), e.clientX, e.clientY);
      },
      { passive: false }
    );

    // Doble clic en el lightbox alterna 100% <-> 240%
    canvas.addEventListener('dblclick', (e) => {
      if (scale > 1.2) {
        scale = 1;
        panX = 0;
        panY = 0;
        applyTransform();
      } else {
        setZoom(2.4, e.clientX, e.clientY);
      }
    });

    // Arrastre con ratón
    canvas.addEventListener('mousedown', (e) => {
      if (e.button !== 0) return;
      isPanning = true;
      startX = e.clientX;
      startY = e.clientY;
      originPanX = panX;
      originPanY = panY;
    });

    window.addEventListener('mousemove', (e) => {
      if (!isPanning) return;
      if (scale <= 1) return;
      panX = originPanX + (e.clientX - startX);
      panY = originPanY + (e.clientY - startY);
      applyTransform();
    });

    window.addEventListener('mouseup', () => {
      isPanning = false;
    });

    // Gestos táctiles: pellizco (pinch-to-zoom) y arrastre de 1 dedo
    function getTouchDist(touches) {
      const dx = touches[0].clientX - touches[1].clientX;
      const dy = touches[0].clientY - touches[1].clientY;
      return Math.hypot(dx, dy);
    }

    canvas.addEventListener(
      'touchstart',
      (e) => {
        if (e.touches.length === 2) {
          isPanning = false;
          pinchStartDist = getTouchDist(e.touches);
          pinchStartScale = scale;
        } else if (e.touches.length === 1 && scale > 1) {
          isPanning = true;
          startX = e.touches[0].clientX;
          startY = e.touches[0].clientY;
          originPanX = panX;
          originPanY = panY;
        }
      },
      { passive: true }
    );

    canvas.addEventListener(
      'touchmove',
      (e) => {
        if (e.touches.length === 2 && pinchStartDist > 0) {
          e.preventDefault();
          const dist = getTouchDist(e.touches);
          const midX = (e.touches[0].clientX + e.touches[1].clientX) / 2;
          const midY = (e.touches[0].clientY + e.touches[1].clientY) / 2;
          setZoom(pinchStartScale * (dist / pinchStartDist), midX, midY);
        } else if (e.touches.length === 1 && isPanning && scale > 1) {
          e.preventDefault();
          panX = originPanX + (e.touches[0].clientX - startX);
          panY = originPanY + (e.touches[0].clientY - startY);
          applyTransform();
        }
      },
      { passive: false }
    );

    canvas.addEventListener('touchend', (e) => {
      if (e.touches.length < 2) pinchStartDist = 0;
      if (e.touches.length === 0) isPanning = false;
    });

    // Atajos de teclado
    window.addEventListener('keydown', (e) => {
      if (!modal.classList.contains('is-open')) return;
      if (e.key === 'Escape') close();
      if (e.key === '+' || e.key === '=') setZoom(scale + 0.5);
      if (e.key === '-') setZoom(scale - 0.5);
      if (e.key === '0') {
        scale = 1;
        panX = 0;
        panY = 0;
        applyTransform();
      }
    });

    // Conectar todos los elementos [data-lightbox] de ambas vistas
    document.querySelectorAll('[data-lightbox]').forEach((trigger) => {
      trigger.addEventListener('click', () => {
        // Evitar abrir si se estaba arrastrando el carrusel
        if (trigger.dataset.dragBlocked === 'true') return;
        const img = trigger.querySelector('img');
        if (!img) return;
        const frame = img.closest('.media-frame');
        const isMissing = frame ? frame.classList.contains('is-placeholder') : false;

        openLightbox({
          src: img.getAttribute('src'),
          title: trigger.dataset.lightboxTitle || img.alt,
          isMissing,
          placeholderLabel: img.dataset.placeholderLabel || img.getAttribute('src')
        });
      });
    });
  }

  /* ------------------------------------------------------------------------
     7. VISTA 02 · FILTROS DE BITÁCORA, COMPARADOR ANTES/DESPUÉS Y CARRUSEL
     ------------------------------------------------------------------------ */
  function initProcessFilters() {
    const filterButtons = document.querySelectorAll('.filter-btn[data-filter]');
    const stages = document.querySelectorAll('.process-stage[data-stage]');
    if (!filterButtons.length || !stages.length) return;

    filterButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const filter = btn.dataset.filter;
        filterButtons.forEach((b) => b.classList.toggle('is-active', b === btn));

        stages.forEach((stage) => {
          const match = filter === 'all' || stage.dataset.stage === filter;
          stage.classList.toggle('is-hidden', !match);
          if (match && typeof gsap !== 'undefined') {
            gsap.fromTo(
              stage,
              { opacity: 0, y: 14 },
              { opacity: 1, y: 0, duration: 0.4, ease: 'power2.out', clearProps: 'transform' }
            );
          }
        });

        if (typeof ScrollTrigger !== 'undefined') {
          ScrollTrigger.refresh();
        }
      });
    });
  }

  function initCompareSlider() {
    const stage = document.getElementById('compare-stage');
    const beforeLayer = document.getElementById('compare-before');
    const divider = document.getElementById('compare-divider');
    const handle = document.getElementById('compare-handle');
    if (!stage || !beforeLayer || !divider || !handle) return;

    let percent = 50;
    let dragging = false;

    function updatePosition(nextPercent) {
      percent = Math.min(98, Math.max(2, nextPercent));
      beforeLayer.style.clipPath = `inset(0 ${100 - percent}% 0 0)`;
      divider.style.left = `${percent}%`;
      handle.style.left = `${percent}%`;
      stage.setAttribute('aria-valuenow', String(Math.round(percent)));
    }

    function updateFromClientX(clientX) {
      const rect = stage.getBoundingClientRect();
      if (!rect.width) return;
      const pct = ((clientX - rect.left) / rect.width) * 100;
      updatePosition(pct);
    }

    stage.addEventListener('pointerdown', (e) => {
      dragging = true;
      stage.setPointerCapture(e.pointerId);
      updateFromClientX(e.clientX);
    });

    stage.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      updateFromClientX(e.clientX);
    });

    const stopDrag = (e) => {
      if (!dragging) return;
      dragging = false;
      if (stage.hasPointerCapture(e.pointerId)) {
        stage.releasePointerCapture(e.pointerId);
      }
    };

    stage.addEventListener('pointerup', stopDrag);
    stage.addEventListener('pointercancel', stopDrag);

    stage.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        updatePosition(percent - 4);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        updatePosition(percent + 4);
      }
    });
  }

  function initProcessCarousel() {
    const carousel = document.getElementById('process-carousel');
    const prevBtn = document.getElementById('carousel-prev');
    const nextBtn = document.getElementById('carousel-next');
    if (!carousel) return;

    const getStep = () => {
      const card = carousel.querySelector('.carousel-card');
      return card ? card.offsetWidth + 24 : 360;
    };

    if (prevBtn) {
      prevBtn.addEventListener('click', () => {
        carousel.scrollBy({ left: -getStep(), behavior: 'smooth' });
      });
    }

    if (nextBtn) {
      nextBtn.addEventListener('click', () => {
        carousel.scrollBy({ left: getStep(), behavior: 'smooth' });
      });
    }

    // Arrastre horizontal con ratón
    let isDown = false;
    let startX = 0;
    let scrollLeft = 0;
    let moved = false;

    carousel.addEventListener('mousedown', (e) => {
      isDown = true;
      moved = false;
      startX = e.pageX - carousel.offsetLeft;
      scrollLeft = carousel.scrollLeft;
    });

    window.addEventListener('mouseup', () => {
      if (!isDown) return;
      isDown = false;
      if (moved) {
        carousel.querySelectorAll('[data-lightbox]').forEach((el) => {
          el.dataset.dragBlocked = 'true';
          setTimeout(() => {
            delete el.dataset.dragBlocked;
          }, 80);
        });
      }
    });

    carousel.addEventListener('mousemove', (e) => {
      if (!isDown) return;
      const x = e.pageX - carousel.offsetLeft;
      const walk = x - startX;
      if (Math.abs(walk) > 6) moved = true;
      if (moved) {
        e.preventDefault();
        carousel.scrollLeft = scrollLeft - walk * 1.15;
      }
    });
  }

  /* ------------------------------------------------------------------------
     8. ARRANQUE GLOBAL
     ------------------------------------------------------------------------ */
  document.addEventListener('DOMContentLoaded', () => {
    initImageFallbacks();
    initSmoothScroll();
    initViewNavigation();
    initModelViewer();
    initLightbox();
    initPlanimetryViewer();
    initProcessFilters();
    initCompareSlider();
    initProcessCarousel();
    initScrollAnimations();
  });
})();
