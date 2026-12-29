// ZolaCarDrive 3D — Unity 6 WebGL Embedded Adapter for Zola Arcade

export function mount(canvas) {
  const stage = canvas.parentElement;
  canvas.style.display = 'none';

  const loader = document.createElement('div');
  loader.className = 'unity-loader-badge';
  loader.textContent = 'Loading Unity 3D WebGL...';

  const iframe = document.createElement('iframe');
  iframe.className = 'unity-frame';
  iframe.style.position = 'absolute';
  iframe.style.inset = '0';
  iframe.style.width = '100%';
  iframe.style.height = '100%';
  iframe.style.border = '0';
  iframe.src = `./unity/zolacardrive3d/index.html?v=${Date.now()}`;
  iframe.title = 'ZolaCarDrive 3D (Unity WebGL)';
  iframe.allow = 'autoplay; fullscreen; gamepad; accelerometer';
  iframe.setAttribute('allowfullscreen', '');

  iframe.addEventListener('load', () => {
    loader.remove();
    try {
      iframe.contentWindow?.focus();
    } catch {
      // ignore cross-context focus errors
    }
  });

  stage.appendChild(iframe);
  stage.appendChild(loader);

  return {
    touchButtons: null,
    start() {
      iframe.contentWindow?.focus();
    },
    restart() {
      iframe.src = `./unity/zolacardrive3d/index.html?v=${Date.now()}`;
    },
    destroy() {
      loader.remove();
      iframe.remove();
      canvas.style.display = '';
    },
  };
}
