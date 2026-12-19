/**
 * Runtime error harness: WebGL 2 availability check, global error/rejection overlay,
 * and Three.js shader compilation/link error reporting.
 */

function escapeHtml(text) {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function getOverlay() {
  return document.getElementById('error-overlay');
}

export function showErrorOverlay({ title = 'Runtime Error', message = '', location = '', stack = '' }) {
  const overlay = getOverlay();
  if (!overlay) return;

  const fullText = [title, message, location, stack].filter(Boolean).join('\n\n');

  overlay.innerHTML = `
    <h1>${escapeHtml(title)}</h1>
    <p>${escapeHtml(message)}</p>
    ${location ? `<p><strong>Location:</strong> ${escapeHtml(location)}</p>` : ''}
    ${stack ? `<pre>${escapeHtml(stack)}</pre>` : ''}
    <button type="button" id="error-copy-btn">Copy</button>
  `;
  overlay.classList.add('visible');

  const copyBtn = document.getElementById('error-copy-btn');
  if (copyBtn) {
    copyBtn.addEventListener('click', () => {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(fullText).then(
          () => { copyBtn.textContent = 'Copied'; },
          () => { copyBtn.textContent = 'Copy Failed'; }
        );
      }
    });
  }
}

export function assertWebGL2Available() {
  const testCanvas = document.createElement('canvas');
  const gl = testCanvas.getContext('webgl2');
  if (!gl) {
    const msg = 'WebGL 2 is required to run Vice Horizon: 1986 Getaway, but it is unavailable in this browser or environment.';
    console.error(msg);
    showErrorOverlay({
      title: 'WebGL 2 Unavailable',
      message: msg
    });
    return false;
  }
  return true;
}

export function installGlobalErrorHandlers() {
  window.addEventListener('error', (event) => {
    const location = event.filename
      ? `${event.filename}:${event.lineno ?? 0}:${event.colno ?? 0}`
      : '';
    const stack = event.error && event.error.stack ? event.error.stack : '';
    const message = event.message || 'Uncaught window error';
    console.error('[ErrorHarness]', message, location, event.error || '');
    showErrorOverlay({
      title: 'Uncaught Error',
      message,
      location,
      stack
    });
  });

  window.addEventListener('unhandledrejection', (event) => {
    const reason = event.reason;
    const message = reason instanceof Error ? reason.message : String(reason);
    const stack = reason instanceof Error && reason.stack ? reason.stack : '';
    console.error('[ErrorHarness] Unhandled rejection:', reason);
    showErrorOverlay({
      title: 'Unhandled Promise Rejection',
      message,
      stack
    });
  });
}

export function installShaderErrorHook(renderer) {
  renderer.debug.checkShaderErrors = true;
  renderer.debug.onShaderError = (gl, program, glVertexShader, glFragmentShader) => {
    const programLog = gl.getProgramInfoLog(program) || '';
    const vertLog = gl.getShaderInfoLog(glVertexShader) || '';
    const fragLog = gl.getShaderInfoLog(glFragmentShader) || '';
    const vertSrc = gl.getShaderSource(glVertexShader) || '';
    const fragSrc = gl.getShaderSource(glFragmentShader) || '';

    console.error('[ShaderError] Program Log:\n', programLog);
    if (vertLog) console.error('[ShaderError] Vertex Log:\n', vertLog);
    if (fragLog) console.error('[ShaderError] Fragment Log:\n', fragLog);
    console.error('[ShaderError] Vertex Source:\n', vertSrc);
    console.error('[ShaderError] Fragment Source:\n', fragSrc);

    showErrorOverlay({
      title: 'WebGL Shader Compilation Error',
      message: 'A shader failed to compile or link. Full shader source and logs have been printed to the browser console.',
      stack: [programLog, vertLog, fragLog].filter(Boolean).join('\n')
    });
  };
}
