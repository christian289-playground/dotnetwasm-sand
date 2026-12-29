const activeLab = document.body.dataset.lab;
const projects = 'https://christian289-playground.github.io/dotnetwasm-';
const labs = [
  ['sand', '모래'], ['ray', '레이 트레이서'], ['chip8', 'CHIP-8'],
  ['inspector', 'DLL 분석기'], ['playground', 'C# 플레이그라운드']
];
const nav = labs.map(([slug, label]) =>
  `<a href="${projects}${slug}/" ${activeLab === slug ? 'aria-current="page"' : ''}>${label}</a>`
).join('');
const repository = `https://github.com/christian289-playground/dotnetwasm-${activeLab}`;
document.querySelector('#topbar').innerHTML = `
  <div class="bar-content">
    <a class="brand" href="${projects}toy/" aria-label="WASM Lab 홈"><img src="./icon.svg" width="32" height="32" alt="">WASM Lab</a>
    <nav aria-label="실험 선택">${nav}</nav>
    <a class="source" href="${repository}" target="_blank" rel="noopener">
      <svg viewBox="0 0 24 24" fill="currentColor" width="19" height="19" aria-hidden="true"><path d="M12 .7a11.6 11.6 0 0 0-3.66 22.6c.58.1.79-.25.79-.56v-2.17c-3.23.7-3.91-1.37-3.91-1.37-.52-1.34-1.29-1.7-1.29-1.7-1.06-.71.07-.7.07-.7 1.17.08 1.79 1.19 1.79 1.19 1.04 1.78 2.73 1.27 3.4.98.1-.75.4-1.27.74-1.56-2.58-.3-5.29-1.29-5.29-5.74 0-1.27.46-2.31 1.2-3.12-.12-.3-.52-1.49.12-3.09 0 0 .98-.31 3.19 1.19a11.17 11.17 0 0 1 5.8 0c2.21-1.5 3.18-1.19 3.18-1.19.65 1.6.25 2.79.13 3.09a4.48 4.48 0 0 1 1.2 3.12c0 4.46-2.72 5.44-5.31 5.73.42.36.79 1.07.79 2.16v3.18c0 .32.21.67.8.56A11.6 11.6 0 0 0 12 .7Z"/></svg>
      GitHub <span aria-hidden="true">↗</span>
    </a>
  </div>`;

export async function boot(url, imports = {}) {
  const { dotnet } = await import(url);
  const runtime = await dotnet.create();
  for (const [name, module] of Object.entries(imports)) runtime.setModuleImports(name, module);
  const exports = await runtime.getAssemblyExports(runtime.getConfig().mainAssemblyName);
  return { exports, runtime };
}

export function ready(message = '실행 준비 완료') {
  document.querySelector('#status').textContent = message;
  document.body.dataset.state = 'ready';
}

export function fail(error) {
  console.error(error);
  document.querySelector('#status').textContent = '불러오지 못했습니다. 새로 고침해 주세요.';
  document.body.dataset.state = 'error';
}

// The pinned array stays put, but memory.grow can replace its backing buffer.
export function surface(canvas, runtime) {
  const context = canvas.getContext('2d', { alpha: false });
  let frame;
  return address => {
    const { buffer } = runtime.localHeapViewU8();
    const { width, height } = canvas;
    if (frame?.data.buffer !== buffer || frame.data.byteOffset !== address || frame.width !== width || frame.height !== height) {
      frame = new ImageData(new Uint8ClampedArray(buffer, address, width * height * 4), width, height);
    }
    context.putImageData(frame, 0, 0);
  };
}
