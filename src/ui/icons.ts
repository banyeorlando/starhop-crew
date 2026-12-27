const paths = {
  share: 'M7 0h2v1h1v1h1v1h1v1h1v1H9v6H7V5H3V4h1V3h1V2h1V1h1zM1 7h4v2H3v5h10V9h-2V7h4v9H1z',
  phone: 'M4 0h8v1h1v14h-1v1H4v-1H3V1h1zM5 2v10h6V2zm2 11v1h2v-1z',
  infinity:
    'M0 5h1V4h2V3h2v1h1v1h1v1h1v1h1V6h1V5h1V4h1V3h2v1h1v1h1v6h-1v1h-1v1h-2v-1h-1v-1h-1v-1H9V9H8v1H7v1H6v1H5v1H3v-1H1v-1H0zM2 6v4h3V9h1V7H5V6zM11 7v2h1v1h2V6h-2v1z',
  harbor: 'M7 0h2v1h5v2H9v1h1v1h1v1h2v2h-2l1 5h2v2H2v-2h2l1-5H3V6h2V5h1V4h1zM6 6v2h4V6zM7 11v2h2v-2z',
  gear: 'M6 0h4v2h2V1h2v1h1v2h-1v2h2v4h-2v2h1v2h-1v1h-2v-1h-2v2H6v-2H4v1H2v-1H1v-2h1v-2H0V6h2V4H1V2h1V1h2v1h2zM6 4v1H5v1H4v4h1v1h1v1h4v-1h1v-1h1V6h-1V5h-1V4zM7 7h2v2H7z',
  workshop: 'M0 3h7v6H0zM8 3h7v6H8zM0 10h3v4H0zm4 0h7v4H4zm8 0h3v4h-3zM2 1h3v1H2zm8 0h3v1h-3z',
  anchor:
    'M6 0h4v1h1v4h-1v1H9v1h3v2H9v5h2v-1h1v-2h-2l3-3 3 3h-2v2h-1v1h-2v1H9v1H7v-1H5v-1H3v-1H2v-2H0l3-3 3 3H4v2h1v1h2V9H4V7h3V6H6V5H5V1h1zM7 2v2h2V2z',
  map: 'M0 3h2V2h2V1h2v1h2v1h2V2h2V1h4v12h-2v1h-2v1h-2v-1H8v-1H6v-1H4v1H2v1H0zM3 4v7h1v-1h1V3H4v1zm4 0v7h2v1h1V5H8V4zm5 0v8h1v-1h1V3h-1v1z',
  replay:
    'M0 2h16v12H0zM2 4v2h2V4zm0 3v2h2V7zm0 3v2h2v-2zm10-6v2h2V4zm0 3v2h2V7zm0 3v2h2v-2zM6 5v6h2v-1h2V9h1V7h-1V6H8V5z',
  swap: 'M9 1h2v1h1v1h1v1h2v1h-2v2h-1v1H9V6H1V3h8zM7 15H5v-1H4v-1H3v-1H1v-1h2V9h1V8h3v2h8v3H7z',
  ghost: 'M5 1h6v1h2v2h1v2h1v9h-3v-2H9v2H7v-2H4v2H1V6h1V4h1V2h2zM4 6v4h2V6zm6 0v4h2V6z',
  crown: 'M0 4h2v1h1v1h2V5h1V4h1V2h2v2h1v1h1v1h2V5h1V4h2v3h-1v3h-1v2H2v-2H1V7H0zM2 13h12v2H2z',
  play: 'M3 1h2v1h2v1h2v1h2v1h2v1h1v3h-1v1h-2v1H9v1H7v1H5v1H3z',
  levels: 'M1 1h6v6H1zM9 1h6v6H9zM1 9h6v6H1zM9 9h6v6H9z',
  sound:
    'M1 5h3V4h1V3h2V2h1v12H7v-1H5v-1H4v-1H1zM10 5h1v1h1v4h-1v1h-1zM12 2h1v1h1v2h1v6h-1v2h-1v1h-1v-2h1v-2h1V6h-1V4h-1z',
  muted:
    'M1 5h3V4h1V3h2V2h1v12H7v-1H5v-1H4v-1H1zM10 5h1v1h1v1h1V6h1V5h1v2h-1v2h1v2h-1v-1h-1V9h-1v1h-1v1h-1V9h1V7h-1z',
  full: 'M1 1h6v2H3v4H1zM9 1h6v6h-2V3H9zM1 9h2v4h4v2H1zM13 9h2v6H9v-2h4z',
  shrink: 'M5 1h2v6H1V5h4zM9 1h2v4h4v2H9zM1 9h6v6H5v-4H1zM9 9h6v2h-4v4H9z',
  pause: 'M3 2h4v12H3zM9 2h4v12H9z',
  back: 'M7 1h2v4h6v6H9v4H7v-2H5v-2H3V9H1V7h2V5h2V3h2z',
  right: 'M7 1h2v2h2v2h2v2h2v2h-2v2h-2v2H9v2H7v-4H1V5h6z',
  jump: 'M7 1h2v2h2v2h2v2h2v2h-4v6H5V9H1V7h2V5h2V3h2z',
  close: 'M2 2h3v2h2v2h2V4h2V2h3v3h-2v2h-2v2h2v2h2v3h-3v-2H9v-2H7v2H5v2H2v-3h2V9h2V7H4V5H2z',
  restart: 'M6 1h5v1h2v2h2v7h-2v2h-2v2H5v-2H3v-2H2V9h3v2h2v1h3v-1h2V5h-2V4H6v2h2v2H1V1h2v2h2V2h1z',
  home: 'M7 1h2v1h2v2h2v2h2v3h-2v6H9v-5H7v5H3V9H1V6h2V4h2V2h2z',
  lock: 'M5 1h6v2h2v4h1v8H2V7h1V3h2zM6 3v1H5v3h6V4h-1V3zM7 9v3h2V9z',
  star: 'M7 1h2v2h1v2h5v3h-2v2h-1v2h1v3h-2v-1H9v-1H7v1H5v1H3v-3h1v-2H3V8H1V5h5V3h1z',
  heart: 'M2 2h4v1h1v1h2V3h1V2h4v1h1v1h1v5h-2v2h-2v2h-2v2H6v-2H4v-2H2V9H0V4h1V3h1z',
  shirt: 'M4 2h2v2h4V2h2v1h2v1h2v4h-3v6H3V8H0V4h2V3h2z',
  gamepad:
    'M3 3h4v1h2V3h4v1h1v2h1v3h1v4h-3v-1h-1v-2H4v2H3v1H0V9h1V6h1V4h1zM4 5v1H3v1h1v1h1V7h1V6H5V5zM10 7v1h1V7zM12 5v1h1V5z',
  clock:
    'M5 1h6v1h2v1h1v2h1v6h-1v2h-1v1h-2v1H5v-1H3v-1H2v-2H1V5h1V3h1V2h2zM5 3v1H4v1H3v6h1v1h1v1h6v-1h1v-1h1V5h-1V4h-1V3zM7 4h2v4h2v2H7z',
  flag: 'M2 1h2v1h11v8H4v5H2zM5 3v3h3V3zM11 3v3h3V3zM8 6v3h3V6z',
}
export type Icon = keyof typeof paths

export function icon(name: Icon) {
  const glint = name === 'heart' ? '<path fill="#ffdcbd" d="M3 4h3v1H4v2H3z"/>' : ''
  return (
    '<svg class="icon icon-' +
    name +
    '" aria-hidden="true" viewBox="0 0 16 16" shape-rendering="crispEdges">' +
    '<path fill="currentColor" fill-rule="evenodd" d="' +
    paths[name] +
    '"/>' +
    glint +
    '</svg>'
  )
}
